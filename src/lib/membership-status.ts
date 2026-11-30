export type MembershipStatus = "PENDING" | "ACTIVE" | "EXPIRING_SOON" | "EXPIRED" | "PENDING_RENEWAL";

export const MEMBERSHIP_MONTHS = 12;
export const RENEWAL_REMINDER_DAYS = 30;
const DAY = 86_400_000;

export const MEMBERSHIP_STATUS_LABEL: Record<MembershipStatus, string> = {
  PENDING: "Pending payment",
  ACTIVE: "ACTIVE",
  EXPIRING_SOON: "EXPIRING SOON",
  EXPIRED: "EXPIRED",
  PENDING_RENEWAL: "PENDING RENEWAL",
};

/** Mirrors public.membership_status_for in the database. */
export function membershipStatus(
  input: { payment_status: string; membership_expires_at: string | null },
  renewalPending = false,
  now = new Date(),
): MembershipStatus {
  if (input.payment_status !== "recorded" || !input.membership_expires_at) return "PENDING";
  const left = new Date(input.membership_expires_at).getTime() - now.getTime();
  if (left > RENEWAL_REMINDER_DAYS * DAY) return "ACTIVE";
  if (renewalPending) return "PENDING_RENEWAL";
  return left > 0 ? "EXPIRING_SOON" : "EXPIRED";
}

/** Benefits (number, certificate, poster) stay open until the expiry date. */
export function membershipBenefitsUnlocked(input: { payment_status: string; membership_expires_at: string | null }, now = new Date()) {
  return input.payment_status === "recorded" && !!input.membership_expires_at && new Date(input.membership_expires_at).getTime() > now.getTime();
}

/** First payment, or renewal once inside the reminder window or after expiry. */
export function membershipCanPay(input: { payment_status: string; membership_expires_at: string | null }, now = new Date()) {
  if (input.payment_status !== "recorded" || !input.membership_expires_at) return true;
  return new Date(input.membership_expires_at).getTime() - now.getTime() <= RENEWAL_REMINDER_DAYS * DAY;
}

export function daysUntilExpiry(expiresAt: string, now = new Date()) {
  return Math.ceil((new Date(expiresAt).getTime() - now.getTime()) / DAY);
}
