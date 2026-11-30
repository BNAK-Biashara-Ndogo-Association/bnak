import { createServerFn } from "@tanstack/react-start";
import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";

import type { Database } from "@/integrations/supabase/types";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { formatIssues, normalizePhone, type FieldErrors } from "@/lib/form-rules";
import { cashAuthorizationSchema, parcelAgentReviewSchema, parcelAgentSchema } from "@/lib/parcel-agent-rules";
import { submissionsClient } from "@/lib/site-forms.functions";

async function hasParcelAdminRole(client: SupabaseClient<Database>, userId: string): Promise<boolean> {
  const { data, error } = await client.rpc("has_role", { _user_id: userId, _role: "admin" });
  if (error) {
    console.error("Parcel administrator role check failed", error.message);
    return false;
  }
  return data === true;
}

export const submitParcelAgentApplication = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => input)
  .handler(async ({ data }): Promise<{ ok: true; id: string } | { ok: false; errors: FieldErrors }> => {
    const parsed = parcelAgentSchema.safeParse(data);
    if (!parsed.success) return { ok: false, errors: formatIssues(parsed.error) };
    const application = parsed.data;
    if (application.companyWebsite) return { ok: true, id: "ignored" };

    const id = crypto.randomUUID();
    const { error } = await submissionsClient().from("parcel_agent_applications").insert({
      id,
      full_name: application.fullName,
      phone: normalizePhone(application.phone),
      email: application.email || null,
      county: application.county,
      constituency: application.constituency,
      ward: application.ward,
      location: application.location,
      business_name: application.businessName || null,
      premises_type: application.premisesType || "Not provided",
      service_category: application.serviceCategory,
      service_type: application.serviceCategory === "cash" ? "both" : application.serviceType || "both",
      cash_service_type: application.serviceCategory === "parcel" ? null : application.cashServiceType || null,
      operating_hours: application.operatingHours,
    });
    if (error) {
      console.error("Parcel agent application insert failed", error.message);
      return { ok: false, errors: { form: "We could not save your application. Please try again or contact BNAK." } };
    }
    return { ok: true, id };
  });

export const getParcelAgentAdminDashboard = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    if (!(await hasParcelAdminRole(context.supabase, context.userId))) {
      return { authorized: false as const, applications: [] };
    }
    const { data, error } = await context.supabase
      .from("parcel_agent_applications")
      .select("*, parcel_agent_notifications(id, status, error, provider_message_id, created_at, updated_at)")
      .order("created_at", { ascending: false });
    if (error) {
      console.error("Parcel agent dashboard read failed", error.message);
      throw new Error("Parcel agent applications could not be loaded. Please try again.");
    }
    return { authorized: true as const, applications: data };
  });

export const updateParcelAgentReview = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => input)
  .handler(async ({ data, context }) => {
    const parsed = parcelAgentReviewSchema.safeParse(data);
    if (!parsed.success) return { ok: false as const, error: parsed.error.issues[0]?.message ?? "Check the review details" };
    if (!(await hasParcelAdminRole(context.supabase, context.userId))) return { ok: false as const, error: "Administrator access is required." };

    const now = new Date().toISOString();
    const { data: application, error } = await context.supabase
      .from("parcel_agent_applications")
      .update({
        status: parsed.data.status,
        admin_notes: parsed.data.adminNotes || null,
        reviewed_by: context.userId,
        reviewed_at: now,
        updated_at: now,
      })
      .eq("id", parsed.data.id)
      .select("*")
      .single();
    if (error || !application) {
      console.error("Parcel agent review update failed", error?.message);
      return { ok: false as const, error: "The application could not be updated. Please try again." };
    }

    if (application.status === "approved") {
      const { sendParcelAgentApproval } = await import("@/lib/parcel-agent-notifications.server");
      const notification = await sendParcelAgentApproval(application);
      return { ok: true as const, application, notification };
    }
    return { ok: true as const, application };
  });

export const retryParcelAgentApproval = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => input)
  .handler(async ({ data, context }) => {
    const parsed = z.object({ id: z.string().uuid() }).safeParse(data);
    if (!parsed.success) return { ok: false as const, error: "Choose a valid application." };
    if (!(await hasParcelAdminRole(context.supabase, context.userId))) return { ok: false as const, error: "Administrator access is required." };

    const { data: application, error } = await context.supabase
      .from("parcel_agent_applications")
      .select("*")
      .eq("id", parsed.data.id)
      .eq("status", "approved")
      .single();
    if (error || !application) return { ok: false as const, error: "The approved application could not be found." };

    const { sendParcelAgentApproval } = await import("@/lib/parcel-agent-notifications.server");
    const notification = await sendParcelAgentApproval(application);
    return { ok: true as const, application, notification };
  });

export const recordAgentCashAuthorization = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => input)
  .handler(async ({ data, context }) => {
    const parsed = cashAuthorizationSchema.safeParse(data);
    if (!parsed.success) return { ok: false as const, error: parsed.error.issues[0]?.message ?? "Check provider authorization details." };
    if (!(await hasParcelAdminRole(context.supabase, context.userId))) return { ok: false as const, error: "Administrator access is required." };
    const now = new Date().toISOString();
    const { data: application, error } = await context.supabase.from("parcel_agent_applications")
      .update({ cash_authorization_status: "authorized", cash_provider_name: parsed.data.providerName, cash_authorization_reference: parsed.data.authorizationReference, cash_authorized_by: context.userId, cash_authorized_at: now, updated_at: now })
      .eq("id", parsed.data.id).eq("status", "approved").in("service_category", ["cash", "both"])
      .select("*").single();
    if (error || !application) return { ok: false as const, error: "Only an approved cash-service application can be authorized. Refresh and try again." };
    return { ok: true as const, application };
  });
