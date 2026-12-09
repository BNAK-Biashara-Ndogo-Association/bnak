import { createServerFn, createServerOnlyFn } from "@tanstack/react-start";
import { createClient } from "@supabase/supabase-js";

import type { Database } from "@/integrations/supabase/types";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { accountPhone, ownsDocument, verifiedAccountContact } from "@/lib/account-rules";
import { isReferrerInvalidError } from "@/lib/referral-rules";
import { EXISTING_MEMBERSHIP_APPLICATION_MESSAGE, membershipSubmissionAction } from "@/lib/membership-application-rules";
import { agentSchema, assistedMembershipSchema, contactSchema, formatIssues, membershipSchema, normalizePhone, phoneMembershipSchema, type FieldErrors } from "./form-rules";
import { professionalLoanSchema, LOAN_FILE_TYPES, LOAN_MAX_FILE_BYTES, validLoanFileHeader } from "./loan-rules";
import { z } from "zod";

type Result = { ok: true; id: string; memberNumber?: string; membershipType?: string } | { ok: false; errors: FieldErrors };

// Public read/write client: the anon role only has an INSERT policy on these two
// tables, so a visitor can submit a form and nothing more.
export const submissionsClient = createServerOnlyFn(() => {
  const url = process.env["SUPABASE_URL"];
  const key = process.env["SUPABASE_PUBLISHABLE_KEY"];
  if (!url || !key) throw new Error("Missing backend environment variables");

  return createClient<Database>(url, key, {
    auth: { storage: undefined, persistSession: false, autoRefreshToken: false },
    global: {
      fetch: (input, init) => {
        const headers = new Headers(init?.headers);
        // Publishable keys are opaque strings, not JWTs: send apikey only.
        if (key.startsWith("sb_") && headers.get("Authorization") === `Bearer ${key}`) {
          headers.delete("Authorization");
        }
        headers.set("apikey", key);
        return fetch(input, { ...init, headers });
      },
    },
  });
});

export const submitMembership = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => input)
  .handler(async ({ data, context }): Promise<Result> => {
    const client = context.supabase;
    const { data: account, error: accountError } = await client.auth.getUser();
    const contact = verifiedAccountContact(account.user);
    if (accountError || account.user?.id !== context.userId || !contact) return { ok: false, errors: { form: "Verify your email or mobile number before registering." } };
    const parsed = (contact.phone ? phoneMembershipSchema : membershipSchema).safeParse(data);
    if (!parsed.success) return { ok: false, errors: formatIssues(parsed.error) };
    const d = parsed.data;
    const id = d.submissionId ?? crypto.randomUUID();
    if (contact.email && d.email.toLowerCase() !== contact.email) return { ok: false, errors: { email: "Use your verified account email." } };
    if (contact.phone && accountPhone(d.phone) !== contact.phone) return { ok: false, errors: { phone: "Use your verified account mobile number." } };
    const readProfile = () => client.from("profiles").select("full_name, phone").eq("id", context.userId).maybeSingle();
    let { data: profile, error: profileError } = await readProfile();
    if (!profileError && !profile) {
      try {
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        // A restored Auth user can predate the profile trigger. Never overwrite a profile
        // created by the trigger or by another registration request.
        const { error: createError } = await supabaseAdmin.from("profiles").upsert(
          { id: account.user.id, full_name: d.fullName, phone: normalizePhone(d.phone) },
          { onConflict: "id", ignoreDuplicates: true },
        );
        if (createError) console.error("Membership profile recovery failed", createError.code);
        else ({ data: profile, error: profileError } = await readProfile());
      } catch {
        console.error("Membership profile recovery is unavailable");
      }
    }
    if (profileError || !profile) {
      console.error("Membership profile unavailable to its owner", profileError?.code ?? "no_visible_row");
      return { ok: false, errors: { form: "Your account details could not be loaded. Please try again." } };
    }
    const { data: existingRetry, error: retryError } = await client.from("membership_applications")
      .select("id,bnak_member_number,membership_type,payment_status")
      .eq("user_id", context.userId).eq("id", id).maybeSingle();
    if (retryError) {
      console.error("Membership retry check failed", retryError.message);
      return { ok: false, errors: { form: "We could not check your membership application. Please try again." } };
    }
    if (existingRetry) {
      return {
        ok: true,
        id: existingRetry.id,
        membershipType: existingRetry.membership_type,
        ...(existingRetry.bnak_member_number ? { memberNumber: existingRetry.bnak_member_number } : {}),
      };
    }
    const { data: existing, error: existingError } = await client.from("membership_applications")
      .select("id").eq("user_id", context.userId).order("created_at", { ascending: false }).limit(1).maybeSingle();
    if (existingError) {
      console.error("Existing membership application check failed", existingError.message);
      return { ok: false, errors: { form: "We could not check your membership application. Please try again." } };
    }
    if (membershipSubmissionAction(existing?.id ?? null, id) === "already-exists") {
      return { ok: false, errors: { form: EXISTING_MEMBERSHIP_APPLICATION_MESSAGE } };
    }
    for (const path of d.certificatePath ? [d.certificatePath] : []) {
      if (!ownsDocument(context.userId, path)) return { ok: false, errors: { form: "Add ID documents belonging to this account." } };
      const { error: documentError } = await client.storage.from("kyc-docs").createSignedUrl(path, 60);
      if (documentError) return { ok: false, errors: { form: "An ID document could not be found. Please upload it again." } };
    }
    const phone = normalizePhone(d.phone);
    if (profile.full_name !== d.fullName || normalizePhone(profile.phone) !== phone) {
      const { error: updateError } = await client.from("profiles")
        .update({ full_name: d.fullName, phone }).eq("id", context.userId).select("id").single();
      if (updateError) return { ok: false, errors: { form: "Your name and phone could not be saved. Please try again." } };
    }
    const { error } = await client.from("membership_applications").insert({
      id,
      user_id: context.userId,
      full_name: d.fullName,
      business_name: d.businessName,
      registered_business_name: d.registeredBusinessName || null,
      registration_number: d.registrationNumber || null,
      turnover_range: d.turnoverRange,
      farming_type: d.membershipType === "farmers" ? d.farmingType || null : null,
      coordinator_area: d.membershipType === "coordinator" ? d.coordinatorArea || null : null,
      coordinator_role: d.membershipType === "coordinator" ? d.coordinatorRole || null : null,
      certificate_path: d.membershipType === "genz" || d.membershipType === "micro" || d.membershipType === "farmers" ? null : d.certificatePath || null,
      phone,
      email: contact.email,
      county: d.county,
      business_type: d.businessType,
      membership_type: d.membershipType,
      constituency: d.constituency,
      ward: d.ward,
      estate: d.estate || null,
      id_type: d.idType,
      country: d.country,
      gender: d.gender,
      age_group: d.ageGroup,
      id_number: d.idNumber,
      premises: d.premises,
      interests: d.interests ?? [],
    });
    if (error) {
      // A repeated tap, another tab, or a renewed connection may have saved it first.
      if (error.code === "23505") {
        const { data: saved } = await client.from("membership_applications")
          .select("id,bnak_member_number,membership_type")
          .eq("user_id", context.userId).order("created_at", { ascending: false }).limit(1).maybeSingle();
        if (saved) {
          if (membershipSubmissionAction(saved.id, id) === "already-exists") {
            return { ok: false, errors: { form: EXISTING_MEMBERSHIP_APPLICATION_MESSAGE } };
          }
          return {
            ok: true,
            id: saved.id,
            membershipType: saved.membership_type,
            ...(saved.bnak_member_number ? { memberNumber: saved.bnak_member_number } : {}),
          };
        }
      }
      console.error("membership insert failed", error.message);
      return { ok: false, errors: { form: "We could not save your application. Please try again or call us." } };
    }
    return { ok: true, id, membershipType: d.membershipType };
  });

export const submitContactMessage = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => input)
  .handler(async ({ data }): Promise<Result> => {
    const parsed = contactSchema.safeParse(data);
    if (!parsed.success) return { ok: false, errors: formatIssues(parsed.error) };
    const d = parsed.data;

    if (d.companyWebsite) return { ok: true, id: "ignored" };

    const id = crypto.randomUUID();
    const { error } = await submissionsClient()
      .from("contact_messages")
      .insert({
        id,
        name: d.name,
        email: d.email,
        phone: d.phone ? normalizePhone(d.phone) : null,
        subject: d.subject,
        message: d.message,
      });

    if (error) {
      return { ok: false, errors: { form: "We could not send your message. Please try again or call us." } };
    }
    return { ok: true, id };
  });

export const submitLoanApplication = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => input)
  .handler(async ({ data, context }): Promise<{ ok: true; id: string; reference: string } | { ok: false; errors: FieldErrors }> => {
    const parsed = professionalLoanSchema.safeParse(data);
    if (!parsed.success) return { ok: false, errors: formatIssues(parsed.error) };
    const d = parsed.data;
    const client = context.supabase;
    const { data: account, error: accountError } = await client.auth.getUser();
    if (accountError || !account.user?.email_confirmed_at) return { ok: false, errors: { form: "Sign in with a confirmed account email before applying." } };
    const id = d.submissionId;
    const { data: existing } = await client.from("loan_applications").select("application_reference").eq("id", id).eq("user_id", context.userId).maybeSingle();
    if (existing?.application_reference) return { ok: true, id, reference: existing.application_reference };
    for (const document of d.documents) {
      if (!document.path.startsWith(`${context.userId}/loans/`)) return { ok: false, errors: { documents: "Upload documents belonging to your account." } };
      const { data: file, error } = await client.storage.from("kyc-docs").download(document.path);
      if (error || !file || file.size > LOAN_MAX_FILE_BYTES || !LOAN_FILE_TYPES.includes(file.type) || !validLoanFileHeader(new Uint8Array(await file.slice(0, 12).arrayBuffer()), file.type)) return { ok: false, errors: { documents: "A document could not be verified. Replace it with a valid PDF or photo." } };
    }
    const { data: saved, error } = await client.from("loan_applications").insert({
      id,
      user_id: context.userId,
      full_name: d.fullName,
      email: d.email,
      member_number: d.memberNumber || null,
      id_number: d.idNumber,
      phone: normalizePhone(d.phone),
      county: d.county,
      constituency: d.constituency,
      ward: d.ward,
      estate: d.estate,
      business_name: d.businessName,
      business_type: d.businessType,
      years_operating: d.yearsOperating,
      monthly_sales: d.monthlySales,
      monthly_expenses: d.monthlyExpenses,
      existing_monthly_repayments: d.existingMonthlyRepayments,
      amount: d.amount,
      months: d.months,
      purpose: d.purpose,
      repayment_source: d.repaymentSource,
      supporting_documents: d.documents,
      consent: d.consent,
      declaration: d.declaration,
      consent_at: new Date().toISOString(),
    }).select("application_reference").single();
    if (error || !saved?.application_reference) return { ok: false, errors: { form: "We could not save your loan application. Please try again." } };
    return { ok: true, id, reference: saved.application_reference };
  });

export const getLoanReceipt = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => z.string().uuid().parse(data))
  .handler(async ({ data, context }) => {
    const { data: receipt, error } = await context.supabase.from("loan_applications")
      .select("application_reference, full_name, business_name, amount, months, status, created_at")
      .eq("id", data).eq("user_id", context.userId).maybeSingle();
    if (error) throw new Error("Your application receipt could not be loaded.");
    return receipt;
  });

export const submitAgentApplication = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => input)
  .handler(async ({ data }): Promise<Result> => {
    const parsed = agentSchema.safeParse(data);
    if (!parsed.success) return { ok: false, errors: formatIssues(parsed.error) };
    const d = parsed.data;
    if (d.companyWebsite) return { ok: true, id: "ignored" };
    const id = crypto.randomUUID();
    const { error } = await submissionsClient().from("agent_applications").insert({
      id,
      full_name: d.fullName,
      id_number: d.idNumber,
      phone: normalizePhone(d.phone),
      county: d.county,
      location: d.location,
      shop_type: d.shopType,
      float_amount: d.floatAmount,
    });
    if (error) return { ok: false, errors: { form: "We could not save your agent application. Please try again." } };
    return { ok: true, id };
  });

/**
 * "Register someone else": the application is tracked by the signed-in helper;
 * the KYC belongs to the applicant, who receives their own BNAK account.
 */
export const submitAssistedMembership = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => input)
  .handler(async ({ data, context }): Promise<Result> => {
    const { data: account, error: accountError } = await context.supabase.auth.getUser();
    if (accountError || !account.user?.email) return { ok: false, errors: { form: "Sign in to your own account before registering someone else." } };
    return saveAssistedMembership(data, context.userId, account.user.email);
  });

export const submitGuestMembership = createServerFn({ method: "POST" })
  .inputValidator((input: { application: unknown; token: string }) => input)
  .handler(async ({ data }): Promise<Result> => {
    const { guestRegistrationToken, guestRegistrationOwner } = await import("./guest-registration.server");
    const token = guestRegistrationToken.safeParse(data?.token);
    if (!token.success) return { ok: false, errors: { form: "Your guest checkout session is unavailable." } };
    return saveAssistedMembership(data.application, guestRegistrationOwner(token.data));
  });

export const getGuestMembershipCheckout = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => z.object({ applicationId: z.string().uuid(), token: z.string().uuid() }).parse(input))
  .handler(async ({ data }) => {
    const { guestRegistrationToken, guestRegistrationOwner } = await import("./guest-registration.server");
    const token = guestRegistrationToken.safeParse(data.token);
    if (!token.success) return null;
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: application, error } = await supabaseAdmin.from("membership_applications")
      .select("id,full_name,phone,membership_type,bnak_member_number,payment_status")
      .eq("id", data.applicationId).eq("registered_by", guestRegistrationOwner(token.data)).maybeSingle();
    if (error) throw new Error("Guest checkout could not be loaded.");
    return application;
  });

async function saveAssistedMembership(input: unknown, ownerId: string, helperEmail?: string): Promise<Result> {
  const parsed = assistedMembershipSchema.safeParse(input);
  if (!parsed.success) return { ok: false, errors: formatIssues(parsed.error) };
  const d = parsed.data;
  const applicantEmail = d.email.toLowerCase() || null;
  if (helperEmail?.toLowerCase() === applicantEmail) return { ok: false, errors: { email: "Use the applicant’s own email, not yours. To register yourself choose “Myself”." } };
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

  const id = d.submissionId ?? crypto.randomUUID();
  const { data: existing } = await supabaseAdmin.from("membership_applications")
    .select("id,membership_type,bnak_member_number").eq("id", id).eq("registered_by", ownerId).maybeSingle();
  if (existing) return { ok: true, id: existing.id, membershipType: existing.membership_type, ...(existing.bnak_member_number ? { memberNumber: existing.bnak_member_number } : {}) };

  const docs = d.certificatePath ? [d.certificatePath] : [];
  if (docs.some((path) => !helperEmail || !ownsDocument(ownerId, path))) return { ok: false, errors: { form: "Upload the applicant’s documents again." } };

  if (applicantEmail) {
    const { data: available, error: availabilityError } = await supabaseAdmin.rpc("assisted_applicant_email_available", { p_email: applicantEmail });
    if (availabilityError || !available) return { ok: false, errors: { email: availabilityError ? "The applicant’s email could not be checked. Please try again." : "This email already has a BNAK account. Ask the applicant to sign in to their existing account." } };
  }
  for (const path of docs) {
    const { error: documentError } = await supabaseAdmin.storage.from("kyc-docs").createSignedUrl(path, 60);
    if (documentError) return { ok: false, errors: { form: "An ID document could not be found. Please upload it again." } };
  }
  // Applicant has no account yet. Helper owns the pending KYC and checkout.
  const { error } = await supabaseAdmin.from("membership_applications").insert({
    id,
    user_id: null,
    registered_by: ownerId,
    referral_input: d.referralInput || null,
    full_name: d.fullName,
    business_name: d.businessName,
    registered_business_name: d.registeredBusinessName || null,
    registration_number: d.registrationNumber || null,
    turnover_range: d.turnoverRange,
    farming_type: d.membershipType === "farmers" ? d.farmingType || null : null,
    coordinator_area: d.membershipType === "coordinator" ? d.coordinatorArea || null : null,
    coordinator_role: d.membershipType === "coordinator" ? d.coordinatorRole || null : null,
    certificate_path: d.membershipType === "genz" || d.membershipType === "micro" || d.membershipType === "farmers" ? null : d.certificatePath || null,
    phone: normalizePhone(d.phone),
    email: applicantEmail,
    county: d.county,
    business_type: d.businessType,
    membership_type: d.membershipType,
    constituency: d.constituency,
    ward: d.ward,
    estate: d.estate || null,
    id_type: d.idType,
    country: d.country,
    gender: d.gender,
    age_group: d.ageGroup,
    id_number: d.idNumber,
    premises: d.premises,
    interests: d.interests ?? [],
  });
  if (error) {
    if (isReferrerInvalidError(error.message)) return { ok: false, errors: { referralInput: "Enter an active BNAK member number or leave the field blank." } };
    console.error("assisted membership insert failed", error.message);
    if (error.code === "23505") {
      let retry = supabaseAdmin.from("membership_applications").select("id,membership_type").eq("registered_by", ownerId);
      retry = applicantEmail ? retry.eq("email", applicantEmail).is("user_id", null) : retry.eq("id", id);
      const { data: saved } = await retry.maybeSingle();
      if (saved) return { ok: true, id: saved.id, membershipType: saved.membership_type };
    }
    return { ok: false, errors: { form: "We could not save this registration. Please try again." } };
  }
  return { ok: true, id, membershipType: d.membershipType };
}
