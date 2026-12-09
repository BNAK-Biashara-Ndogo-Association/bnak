import { createServerOnlyFn } from "@tanstack/react-start";
import { canProvisionApplicant } from "@/lib/assisted-registration-rules";
import { MPESA_CALLBACK_ORIGIN } from "@/lib/mpesa-rules";

/** Runs only after a verified receipt; deterministic account ID makes retries safe. */
export const completePaidAssistedMembership = createServerOnlyFn(async (applicationId: string) => {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data: application, error } = await supabaseAdmin
    .from("membership_applications")
    .select(
      "id,user_id,registered_by,full_name,phone,email,payment_status,status,payment_reference,id_front_path,id_back_path,certificate_path",
    )
    .eq("id", applicationId)
    .maybeSingle();
  if (error || !application) throw new Error("Paid registration could not be loaded.");
  const needsProvisioning = canProvisionApplicant(application);
  const linkedApplicant =
    !!application.registered_by &&
    application.user_id === application.id &&
    application.payment_status === "recorded" &&
    application.status === "verified" &&
    !!application.payment_reference;
  if (!needsProvisioning && !linkedApplicant) return;
  const applicantEmail = application.email;
  const applicantPhone = application.phone.replace(/^\+?254|^0/, "254");
  const { data: payment, error: paymentError } = await supabaseAdmin
    .from("mpesa_payments")
    .select("id")
    .eq("membership_application_id", application.id)
    .eq("purpose", "membership")
    .eq("status", "paid")
    .eq("mpesa_receipt_number", application.payment_reference ?? "")
    .limit(1)
    .maybeSingle();
  if (paymentError || !payment) throw new Error("A verified membership payment is required.");

  // Only the applicant can verify their contact details.
  const applicantId = application.id;
  const { data: existing } = await supabaseAdmin.auth.admin.getUserById(applicantId);
  let applicant = existing.user;
  if (!applicant && needsProvisioning) {
    const { data: created, error: createError } = await supabaseAdmin.auth.admin.createUser({
      id: applicantId,
      ...(applicantEmail
        ? { email: applicantEmail, email_confirm: false }
        : { phone: applicantPhone, phone_confirm: false }),
      user_metadata: {
        full_name: application.full_name,
        phone: application.phone,
        registered_by: application.registered_by,
      },
    });
    applicant = created.user;
    if (createError || !applicant) {
      const { data: retry } = await supabaseAdmin.auth.admin.getUserById(applicantId);
      applicant = retry.user;
    }
  }
  const matchesApplicant = applicantEmail
    ? applicant?.email?.toLowerCase() === applicantEmail.toLowerCase()
    : applicant?.phone?.replace(/^\+/, "") === applicantPhone;
  if (!applicant || !matchesApplicant) {
    throw new Error("Applicant identity mismatch.");
  }
  if (needsProvisioning) {
    const moved: Record<string, string> = {};
    for (const path of [
      application.id_front_path,
      application.id_back_path,
      application.certificate_path,
    ]) {
      if (!path) continue;
      const fileName = path.split("/")[1];
      if (!fileName) throw new Error("Invalid document path.");
      const target = `${applicantId}/${fileName}`;
      const { data: file, error: downloadError } = await supabaseAdmin.storage
        .from("kyc-docs")
        .download(path);
      if (downloadError || !file) throw new Error("Applicant document transfer needs retrying.");
      const { error: uploadError } = await supabaseAdmin.storage
        .from("kyc-docs")
        .upload(target, file, { upsert: true, contentType: file.type });
      if (uploadError) throw new Error("Applicant document transfer needs retrying.");
      moved[path] = target;
    }
    // The existing paid-member trigger assigns the permanent number on this update.
    const { error: updateError } = await supabaseAdmin
      .from("membership_applications")
      .update({
        user_id: applicantId,
        payment_status: application.payment_status,
        id_front_path: application.id_front_path
          ? (moved[application.id_front_path] ?? null)
          : null,
        id_back_path: application.id_back_path ? (moved[application.id_back_path] ?? null) : null,
        certificate_path: application.certificate_path
          ? (moved[application.certificate_path] ?? null)
          : null,
      })
      .eq("id", application.id)
      .is("user_id", null);
    if (updateError) throw new Error("Payment received; membership activation needs retrying.");
  }

  // Supabase records the recovery send on the account for callback/status retries.
  if (!applicantEmail || applicant.email_confirmed_at || applicant.recovery_sent_at) return;
  const { submissionsClient } = await import("@/lib/site-forms.functions");
  const { error: emailError } = await submissionsClient().auth.resetPasswordForEmail(applicantEmail, {
    redirectTo: new URL("/reset-password", MPESA_CALLBACK_ORIGIN).href,
  });
  if (emailError) throw new Error("Applicant password setup email could not be sent.");
});
