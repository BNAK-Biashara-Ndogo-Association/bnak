import { createServerOnlyFn } from "@tanstack/react-start";
import { canProvisionApplicant } from "@/lib/assisted-registration-rules";

/** Runs only after a verified receipt; deterministic account ID makes retries safe. */
export const completePaidAssistedMembership = createServerOnlyFn(async (applicationId: string) => {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data: application, error } = await supabaseAdmin.from("membership_applications")
    .select("id,user_id,registered_by,full_name,phone,email,payment_status,status,payment_reference,id_front_path,id_back_path,certificate_path")
    .eq("id", applicationId).maybeSingle();
  if (error || !application) throw new Error("Paid registration could not be loaded.");
  if (!canProvisionApplicant(application)) return;
  const applicantEmail = application.email;
  if (!applicantEmail) throw new Error("Applicant email is missing.");
  const { data: payment, error: paymentError } = await supabaseAdmin.from("mpesa_payments")
    .select("id").eq("membership_application_id", application.id).eq("status", "paid")
    .eq("mpesa_receipt_number", application.payment_reference ?? "").limit(1).maybeSingle();
  if (paymentError || !payment) throw new Error("A verified membership payment is required.");

  // Never confirm the applicant’s email on the helper’s behalf.
  const applicantId = application.id;
  const { data: existing } = await supabaseAdmin.auth.admin.getUserById(applicantId);
  if (!existing.user) {
    const { error: createError } = await supabaseAdmin.auth.admin.createUser({
      id: applicantId,
      email: applicantEmail,
      email_confirm: false,
      user_metadata: { full_name: application.full_name, phone: application.phone, registered_by: application.registered_by },
    });
    if (createError) {
      const { data: retry } = await supabaseAdmin.auth.admin.getUserById(applicantId);
      if (!retry.user || retry.user.email?.toLowerCase() !== applicantEmail.toLowerCase()) throw new Error("Payment received; applicant account setup needs retrying.");
    }
  } else if (existing.user.email?.toLowerCase() !== applicantEmail.toLowerCase()) {
    throw new Error("Applicant identity mismatch.");
  }
  const moved: Record<string, string> = {};
  for (const path of [application.id_front_path, application.id_back_path, application.certificate_path]) {
    if (!path) continue;
    const fileName = path.split("/")[1];
    if (!fileName) throw new Error("Invalid document path.");
    const target = `${applicantId}/${fileName}`;
    const { data: file, error: downloadError } = await supabaseAdmin.storage.from("kyc-docs").download(path);
    if (downloadError || !file) throw new Error("Applicant document transfer needs retrying.");
    const { error: uploadError } = await supabaseAdmin.storage.from("kyc-docs").upload(target, file, { upsert: true, contentType: file.type });
    if (uploadError) throw new Error("Applicant document transfer needs retrying.");
    moved[path] = target;
  }
  // The existing paid-member trigger assigns the permanent number on this update.
  const { error: updateError } = await supabaseAdmin.from("membership_applications").update({
    user_id: applicantId,
    id_front_path: application.id_front_path ? moved[application.id_front_path] ?? null : null,
    id_back_path: application.id_back_path ? moved[application.id_back_path] ?? null : null,
    certificate_path: application.certificate_path ? moved[application.certificate_path] ?? null : null,
  }).eq("id", application.id).is("user_id", null);
  if (updateError) throw new Error("Payment received; membership activation needs retrying.");
});