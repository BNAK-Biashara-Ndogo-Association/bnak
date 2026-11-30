export function canProvisionApplicant(application: { registered_by: string | null; user_id: string | null; payment_status: string; status: string; payment_reference: string | null }) {
  return !!application.registered_by && !application.user_id && application.payment_status === "recorded" && application.status === "verified" && !!application.payment_reference;
}