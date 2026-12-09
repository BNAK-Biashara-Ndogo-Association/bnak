import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { accountPhone, verifiedAccountContact } from "@/lib/account-rules";
import { eacApplicationSchema, eacPackage, eacReference, recommendEacPackage } from "@/lib/eac-rules";
import { isKenyanPhone } from "@/lib/form-rules";
import { createMpesaConfig, MPESA_CALLBACK_ORIGIN } from "@/lib/mpesa-rules";
import { initiateDarajaPayment } from "@/lib/mpesa.server";

export const submitEacApplication = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => input)
  .handler(async ({ data, context }) => {
    const parsed = eacApplicationSchema.safeParse(data);
    if (!parsed.success) return { ok: false as const, message: parsed.error.issues[0]?.message ?? "Check your details" };
    const input = parsed.data;
    if (!input.email) {
      const { data: account, error } = await context.supabase.auth.getUser();
      const contact = verifiedAccountContact(account.user);
      if (error || account.user?.id !== context.userId || !contact?.phone || accountPhone(input.phone) !== contact.phone) {
        return { ok: false as const, message: "Enter an email address or use your verified account mobile number." };
      }
    }
    if (input.documents.some((doc) => !doc.path.startsWith(`${context.userId}/eac/`))) return { ok: false as const, message: "Upload documents from your own account." };
    const chosen = eacPackage(input.package);
    if (!chosen) return { ok: false as const, message: "Choose a package." };
    const reference = eacReference(input.submissionId);
    const { data: existing } = await context.supabase.from("eac_kyc_applications").select("id,reference").eq("id", input.submissionId).maybeSingle();
    if (existing) return { ok: true as const, id: existing.id, reference: existing.reference, fee: chosen.amount };
    const { error } = await context.supabase.from("eac_kyc_applications").insert({
      id: input.submissionId, user_id: context.userId, reference,
      full_name: input.fullName, email: input.email, phone: input.phone,
      nationality_country: input.country, region: input.region, town: input.town,
      gender: input.gender, age_group: input.ageGroup,
      id_type: input.idType, id_number: input.idNumber || null,
      business_name: input.businessName, business_type: input.businessType, turnover_range: input.turnoverRange,
      kenya_county: input.kenyaCounty, kenya_constituency: input.kenyaConstituency, kenya_ward: input.kenyaWard, kenya_location: input.kenyaLocation,
      branches: input.branches, years_operating: input.yearsOperating ?? null,
      documents: input.documents, documents_missing: input.documentsMissing, documents_note: input.documentsNote || null,
      recommended_package: recommendEacPackage(input), package: chosen.id, fee: chosen.amount,
      disclaimer_accepted: true,
    });
    if (error) { console.error("EAC application insert failed", error.message); return { ok: false as const, message: "Your application could not be saved. Please try again." }; }
    return { ok: true as const, id: input.submissionId, reference, fee: chosen.amount };
  });

export const startEacMpesaPayment = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ applicationId: z.string().uuid(), phone: z.string().trim().max(20).refine(isKenyanPhone, "Enter a valid Kenyan M-Pesa phone number") }).strict().parse(input))
  .handler(async ({ data, context }) => {
    const { data: application, error } = await context.supabase.from("eac_kyc_applications")
      .select("id,package,payment_status").eq("id", data.applicationId).eq("user_id", context.userId).maybeSingle();
    if (error || !application) return { ok: false as const, message: "Your application could not be found." };
    if (application.payment_status === "recorded") return { ok: false as const, message: "Payment is already recorded." };
    const chosen = eacPackage(application.package);
    if (!chosen) return { ok: false as const, message: "Package unavailable." };
    const config = createMpesaConfig({
      consumerKey: process.env["MPESA_CONSUMER_KEY"], consumerSecret: process.env["MPESA_CONSUMER_SECRET"],
      passkey: process.env["MPESA_PASSKEY"], shortcode: process.env["MPESA_SHORTCODE"], environment: process.env["MPESA_ENVIRONMENT"],
    });
    if (!config) return { ok: false as const, message: "M-Pesa setup is not complete. No payment has been collected." };
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    return initiateDarajaPayment(supabaseAdmin, config, {
      purpose: "eac", targetId: application.id, userId: context.userId, amount: chosen.amount, phone: data.phone,
      description: `BNAK EAC ${chosen.name}`,
    }, MPESA_CALLBACK_ORIGIN);
  });
