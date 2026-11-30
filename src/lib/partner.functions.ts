import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { isKenyanPhone } from "@/lib/form-rules";
import { createMpesaConfig, MPESA_CALLBACK_ORIGIN } from "@/lib/mpesa-rules";
import { initiateDarajaPayment } from "@/lib/mpesa.server";
import { submissionsClient } from "@/lib/site-forms.functions";
import { partnerApplicationSchema, partnerFee, partnerReference, commissionReviewSchema } from "@/lib/partner-rules";

const COLUMNS = "id,reference,company_name,organisation_type,registration_number,contact_person,contact_position,phone,email,partnership_areas,tier,county,fee,payment_status,payment_reference,paid_at,created_at,commission_requested,commission_status,commission_review_notes,partnership_status,partnership_expires_at,partnership_review_notes";

export const getPublicPartners = createServerFn({ method: "GET" }).handler(async () => {
  const { data, error } = await submissionsClient().rpc("get_public_partners");
  if (error) {
    console.error("Public partner directory failed", error.message);
    return { partners: [], error: "The partner directory is temporarily unavailable." };
  }
  return { partners: data ?? [], error: null };
});

export const submitPartnerApplication = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => partnerApplicationSchema.parse(input))
  .handler(async ({ data, context }) => {
    const { data: existing } = await context.supabase.from("partner_applications").select("id,reference").eq("id", data.applicationId).eq("user_id", context.userId).maybeSingle();
    if (existing) return { ok: true as const, id: existing.id, reference: existing.reference };
    const reference = partnerReference(data.applicationId);
    const { error } = await context.supabase.from("partner_applications").insert({
      id: data.applicationId, user_id: context.userId, reference,
      company_name: data.companyName, organisation_type: data.organisationType, registration_number: data.registrationNumber,
      contact_person: data.contactPerson, contact_position: data.position, phone: data.phone, email: data.email,
      partnership_areas: [data.areaDescription], tier: data.tier, county: data.tier === "county" ? data.county ?? null : null, fee: partnerFee(data.tier),
      commission_requested: false,
      commission_status: "not_requested",
    });
    if (error) { console.error("Partner application failed", error.message); return { ok: false as const, message: "Registration could not be saved. Please try again." }; }
    return { ok: true as const, id: data.applicationId, reference };
  });

export const startPartnerPayment = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ applicationId: z.string().uuid(), phone: z.string().trim().max(20).refine(isKenyanPhone, "Enter a valid Kenyan M-Pesa phone number") }).strict().parse(input))
  .handler(async ({ data, context }) => {
    const { data: app } = await context.supabase.from("partner_applications").select("id,payment_status,reference,fee")
      .eq("id", data.applicationId).eq("user_id", context.userId).maybeSingle();
    if (!app) return { ok: false as const, message: "Registration not found." };
    if (app.payment_status === "paid") return { ok: false as const, message: "This partnership is already paid." };
    const config = createMpesaConfig({
      consumerKey: process.env["MPESA_CONSUMER_KEY"], consumerSecret: process.env["MPESA_CONSUMER_SECRET"],
      passkey: process.env["MPESA_PASSKEY"], shortcode: process.env["MPESA_SHORTCODE"], environment: process.env["MPESA_ENVIRONMENT"],
    });
    if (!config) return { ok: false as const, message: "M-Pesa setup is not complete. No payment has been collected." };
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    return initiateDarajaPayment(supabaseAdmin, config, {
      purpose: "partner", targetId: app.id, userId: context.userId, amount: app.fee, phone: data.phone,
      description: `BNAK Partner ${app.reference}`,
    }, MPESA_CALLBACK_ORIGIN);
  });

export const getMyPartnerApplications = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data } = await context.supabase.from("partner_applications").select(COLUMNS).eq("user_id", context.userId).order("created_at", { ascending: false }).limit(500);
    return data ?? [];
  });

export const reviewPartnerCommission = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => commissionReviewSchema.parse(input))
  .handler(async ({ data, context }) => {
    const { data: admin, error: roleError } = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" });
    if (roleError || admin !== true) return { ok: false as const, error: "Administrator access is required." };
    const { error } = await context.supabase.rpc("review_partner_commission", { p_id: data.id, p_status: data.status, p_notes: data.notes });
    if (error) return { ok: false as const, error: "The commission review could not be saved." };
    return { ok: true as const };
  });
