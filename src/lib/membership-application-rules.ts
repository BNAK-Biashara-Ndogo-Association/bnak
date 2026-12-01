import { membershipCanPay } from "@/lib/membership-status";

export const EXISTING_MEMBERSHIP_APPLICATION_MESSAGE =
  "Your account already has a membership application. You cannot add another package; manage payment, renewal or available upgrades from My BNAK account.";

export function membershipSubmissionAction(existingApplicationId: string | null, submissionId: string): "create" | "retry" | "already-exists" {
  if (!existingApplicationId) return "create";
  return existingApplicationId === submissionId ? "retry" : "already-exists";
}

export function primaryMembershipApplication<T extends { payment_status: string }>(applications: readonly T[]): T | null {
  return applications.find((application) => application.payment_status === "recorded") ?? applications[0] ?? null;
}

export function membershipApplicationPaymentAction(
  application: { id: string; payment_status: string; membership_expires_at: string | null },
  primaryApplicationId: string,
  now = new Date(),
): "pay" | "renew" | "unavailable" | "history" | "additional" {
  if (application.id !== primaryApplicationId) {
    return application.payment_status === "recorded" ? "history" : "additional";
  }
  if (!membershipCanPay(application, now)) return "unavailable";
  return application.payment_status === "recorded" ? "renew" : "pay";
}
