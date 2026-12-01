export const EXISTING_MEMBERSHIP_APPLICATION_MESSAGE =
  "Your account already has a membership application. You cannot add another package; manage payment, renewal or available upgrades from My BNAK account.";

export function membershipSubmissionAction(existingApplicationId: string | null, submissionId: string): "create" | "retry" | "already-exists" {
  if (!existingApplicationId) return "create";
  return existingApplicationId === submissionId ? "retry" : "already-exists";
}
