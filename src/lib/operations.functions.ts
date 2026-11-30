import { createServerFn } from "@tanstack/react-start";
import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";

import type { Database } from "@/integrations/supabase/types";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { ownsDocument } from "@/lib/account-rules";
import { EVENTS, getMembershipTier } from "@/lib/site-data";
import {
  contactStatusSchema,
  eventConfirmationAllowed,
  eventFeeSettingsSchema,
  eventRegistrationStatusSchema,
  loanReviewSchema,
  membershipPaymentSchema,
  membershipReviewSchema,
  partnershipReviewSchema,
  normalizeEventFees,
} from "@/lib/operations-rules";

async function hasOperationsAdminRole(client: SupabaseClient<Database>, userId: string) {
  const { data, error } = await client.rpc("has_role", { _user_id: userId, _role: "admin" });
  if (error) {
    console.error("Operations administrator role check failed", error.message);
    return false;
  }
  return data === true;
}

export const getOperationsDashboard = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    if (!(await hasOperationsAdminRole(context.supabase, context.userId))) {
      return { authorized: false as const, partnerApplications: [], memberships: [], eacApplications: [], loans: [], eventRegistrations: [], contactMessages: [], eventFees: [], mpesaPayments: [], kaziListings: [], kaziSales: [], kaziOpportunities: [], kaziReferralVisits: [] };
    }
    const client = context.supabase;
    const [partnerApplications, memberships, eacApplications, loans, eventRegistrations, contactMessages, eventFees, mpesaPayments, kaziListings, kaziSales, kaziOpportunities, kaziReferralVisits] = await Promise.all([
      client.from("partner_applications").select("*").order("created_at", { ascending: false }).limit(500),
      client.from("membership_applications").select("*").order("created_at", { ascending: false }),
      client.from("eac_kyc_applications").select("*").order("created_at", { ascending: false }).limit(500),
      client.from("loan_applications").select("*").order("created_at", { ascending: false }),
      client.from("event_registrations").select("*").order("created_at", { ascending: false }),
      client.from("contact_messages").select("*").order("created_at", { ascending: false }),
      client.from("event_fee_settings").select("*").order("event_key"),
      client.from("mpesa_payments").select("id,purpose,membership_application_id,event_registration_id,amount,status,mpesa_receipt_number,created_at").order("created_at", { ascending: false }),
      client.from("kazi_listings").select("*,partner_applications(company_name,reference)").order("created_at", { ascending: false }).limit(500),
      client.from("kazi_sales").select("*").order("created_at", { ascending: false }).limit(500),
      client.from("kazi_opportunities").select("*").order("created_at", { ascending: false }).limit(500),
      client.from("kazi_referral_visits").select("id,listing_id,opportunity_id,created_at").order("created_at", { ascending: false }).limit(1000),
    ]);
    const failures = [partnerApplications.error, memberships.error, eacApplications.error, loans.error, eventRegistrations.error, contactMessages.error, eventFees.error, mpesaPayments.error, kaziListings.error, kaziSales.error, kaziOpportunities.error, kaziReferralVisits.error].filter(Boolean);
    if (failures.length) {
      console.error("Operations dashboard read failed", failures[0]?.message);
      throw new Error("The administration records could not be loaded. Please try again.");
    }
    return {
      authorized: true as const,
      partnerApplications: partnerApplications.data ?? [],
      memberships: memberships.data ?? [],
      eacApplications: eacApplications.data ?? [],
      loans: loans.data ?? [],
      eventRegistrations: eventRegistrations.data ?? [],
      contactMessages: contactMessages.data ?? [],
      eventFees: eventFees.data ?? [],
      mpesaPayments: mpesaPayments.data ?? [],
      kaziListings: kaziListings.data ?? [],
      kaziSales: kaziSales.data ?? [],
      kaziOpportunities: kaziOpportunities.data ?? [],
      kaziReferralVisits: kaziReferralVisits.data ?? [],
    };
  });

export const updatePartnerDirectory = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => input)
  .handler(async ({ data, context }) => {
    const parsed = partnershipReviewSchema.safeParse(data);
    if (!parsed.success) return { ok: false as const, error: parsed.error.issues[0]?.message ?? "Check the partnership review details." };
    if (!(await hasOperationsAdminRole(context.supabase, context.userId))) return { ok: false as const, error: "Administrator access is required." };
    const { error } = await context.supabase.rpc("review_partner_directory", {
      p_id: parsed.data.id,
      p_status: parsed.data.status,
      p_expires_at: parsed.data.expiresAt || "",
      p_notes: parsed.data.adminNotes,
    });
    if (error) {
      console.error("Partner directory review failed", error.message);
      const message = error.message.includes("verified partnership payment") ? "Approve only after the partnership payment has been verified." : error.message.includes("expiry must be in the future") ? "Choose a future expiry date or leave expiry blank." : "The partnership status could not be saved.";
      return { ok: false as const, error: message };
    }
    return { ok: true as const };
  });

export const updateMembershipReview = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => input)
  .handler(async ({ data, context }) => {
    const parsed = membershipReviewSchema.safeParse(data);
    if (!parsed.success) return { ok: false as const, error: parsed.error.issues[0]?.message ?? "Check the review details." };
    if (!(await hasOperationsAdminRole(context.supabase, context.userId))) return { ok: false as const, error: "Administrator access is required." };
    const client = context.supabase;
    if (parsed.data.status === "verified") {
      const { data: existing, error: readError } = await client.from("membership_applications")
        .select("user_id,id_front_path,id_back_path,certificate_path").eq("id", parsed.data.id).single();
      if (readError || !existing) return { ok: false as const, error: "The membership application could not be found." };
      const documentOwner = existing.user_id;
      const paths = [existing.id_front_path, existing.id_back_path, existing.certificate_path].filter((path): path is string => !!path);
      for (const path of paths) {
        if (!documentOwner || !ownsDocument(documentOwner, path)) {
          return { ok: false as const, error: "A historical KYC document must be recovered before this application can be verified." };
        }
        const { data: exists, error } = await client.storage.from("kyc-docs").exists(path);
        if (error || !exists) return { ok: false as const, error: "A historical KYC document is unavailable. Recover it before verifying this application." };
      }
    }
    const { data: application, error } = await client.from("membership_applications").update({
      status: parsed.data.status,
      review_notes: parsed.data.adminNotes || null,
      reviewed_by: context.userId,
      reviewed_at: new Date().toISOString(),
    }).eq("id", parsed.data.id).select("id,status,reviewed_at").single();
    if (error || !application) return { ok: false as const, error: "The membership review could not be saved." };
    return { ok: true as const, application };
  });

export const recordMembershipPayment = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => input)
  .handler(async ({ data, context }) => {
    const parsed = membershipPaymentSchema.safeParse(data);
    if (!parsed.success) return { ok: false as const, error: parsed.error.issues[0]?.message ?? "Check the payment details." };
    if (!(await hasOperationsAdminRole(context.supabase, context.userId))) return { ok: false as const, error: "Administrator access is required." };
    const client = context.supabase;
    const { data: existing, error: readError } = await client.from("membership_applications").select("id,membership_type").eq("id", parsed.data.id).single();
    if (readError || !existing) return { ok: false as const, error: "The membership application could not be found." };
    const tier = getMembershipTier(existing.membership_type);
    if (!tier) return { ok: false as const, error: "The membership package is no longer available." };
    const { data: application, error } = await client.from("membership_applications").update({
      payment_status: "recorded",
      payment_amount: tier.amount,
      payment_method: parsed.data.paymentMethod,
      payment_reference: parsed.data.paymentReference,
      payment_recorded_by: context.userId,
      payment_recorded_at: new Date().toISOString(),
    }).eq("id", existing.id).select("id,payment_status,payment_amount,payment_method,payment_reference").single();
    if (error || !application) return { ok: false as const, error: "The payment record could not be saved." };
    return { ok: true as const, application };
  });

export const getMembershipDocumentUrl = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => input)
  .handler(async ({ data, context }) => {
    const parsed = z.object({ id: z.string().uuid(), document: z.enum(["idFront", "idBack", "certificate"]) }).strict().safeParse(data);
    if (!parsed.success) return { ok: false as const, error: "Choose a valid application document." };
    if (!(await hasOperationsAdminRole(context.supabase, context.userId))) return { ok: false as const, error: "Administrator access is required." };
    const { data: application, error: readError } = await context.supabase.from("membership_applications").select("user_id,id_front_path,id_back_path,certificate_path").eq("id", parsed.data.id).single();
    if (readError || !application) return { ok: false as const, error: "The membership application could not be found." };
    const path = parsed.data.document === "idFront" ? application.id_front_path : parsed.data.document === "idBack" ? application.id_back_path : application.certificate_path;
    if (!path || !application.user_id || !path.startsWith(`${application.user_id}/`)) return { ok: false as const, error: "This document is not available." };
    const { data: signed, error } = await context.supabase.storage.from("kyc-docs").createSignedUrl(path, 60);
    if (error || !signed?.signedUrl) return { ok: false as const, error: "The private document could not be opened." };
    return { ok: true as const, url: signed.signedUrl };
  });

export const updateLoanReview = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => input)
  .handler(async ({ data, context }) => {
    const parsed = loanReviewSchema.safeParse(data);
    if (!parsed.success) return { ok: false as const, error: parsed.error.issues[0]?.message ?? "Check the review details." };
    if (!(await hasOperationsAdminRole(context.supabase, context.userId))) return { ok: false as const, error: "Administrator access is required." };
    const { data: application, error } = await context.supabase.from("loan_applications").update({
      status: parsed.data.status,
      review_notes: parsed.data.adminNotes || null,
      reviewed_by: context.userId,
      reviewed_at: new Date().toISOString(),
    }).eq("id", parsed.data.id).select("id,application_reference,status,reviewed_at").single();
    if (error || !application) return { ok: false as const, error: "The loan review could not be saved." };
    return { ok: true as const, application };
  });

export const updateContactMessageStatus = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => input)
  .handler(async ({ data, context }) => {
    const parsed = contactStatusSchema.safeParse(data);
    if (!parsed.success) return { ok: false as const, error: "Choose a valid message status." };
    if (!(await hasOperationsAdminRole(context.supabase, context.userId))) return { ok: false as const, error: "Administrator access is required." };
    const { error } = await context.supabase.from("contact_messages").update({ status: parsed.data.status }).eq("id", parsed.data.id);
    if (error) return { ok: false as const, error: "The message status could not be saved." };
    return { ok: true as const };
  });

export const updateEventRegistrationStatus = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => input)
  .handler(async ({ data, context }) => {
    const parsed = eventRegistrationStatusSchema.safeParse(data);
    if (!parsed.success) return { ok: false as const, error: "Choose a valid registration status." };
    if (!(await hasOperationsAdminRole(context.supabase, context.userId))) return { ok: false as const, error: "Administrator access is required." };
    const client = context.supabase;
    const { data: registration, error: readError } = await client.from("event_registrations").select("id,fee").eq("id", parsed.data.id).single();
    if (readError || !registration) return { ok: false as const, error: "The event registration could not be found." };
    if (parsed.data.status === "confirmed" && registration.fee > 0) {
      const { data: paidPayments, error: paymentError } = await client.from("mpesa_payments").select("id").eq("event_registration_id", registration.id).eq("status", "paid").limit(1);
      if (paymentError || !eventConfirmationAllowed(registration.fee, parsed.data.status, paidPayments?.length ?? 0)) return { ok: false as const, error: "A paid event registration requires a verified Daraja payment receipt." };
    }
    const { error } = await client.from("event_registrations").update({ status: parsed.data.status }).eq("id", parsed.data.id);
    if (error) return { ok: false as const, error: "The event registration could not be updated." };
    return { ok: true as const };
  });

export const publishEventFees = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => input)
  .handler(async ({ data, context }) => {
    const parsed = eventFeeSettingsSchema.safeParse(data);
    if (!parsed.success) return { ok: false as const, error: parsed.error.issues[0]?.message ?? "Check the event fees." };
    if (!EVENTS.some((event) => event.date === parsed.data.eventKey)) return { ok: false as const, error: "Choose an event from the existing event list." };
    if (!(await hasOperationsAdminRole(context.supabase, context.userId))) return { ok: false as const, error: "Administrator access is required." };
    const { error } = await context.supabase.from("event_fee_settings").upsert(normalizeEventFees(parsed.data), { onConflict: "event_key" });
    if (error) return { ok: false as const, error: "The event fees could not be published." };
    return { ok: true as const };
  });
