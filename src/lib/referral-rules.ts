/** Unified BNAK referral identity: every active member refers with their membership number. */
export const REFERRAL_RATES = { membership: 20, monday: 15, event: 15 } as const;
export const COMMISSION_STATUSES = ["pending", "verified", "approved", "paid"] as const;
export type CommissionStatus = (typeof COMMISSION_STATUSES)[number];
export const PROGRAMME_LABELS: Record<string, string> = { membership: "BNAK Membership", monday: "Biashara Monday", event: "Paid events", kazi: "BNAK KAZI" };
export const REFERRAL_STORAGE_KEY = "bnak-referral";

export function normalizeReferral(input: string | null | undefined): string {
  return (input ?? "").trim().toUpperCase().replace(/\s+/g, "").slice(0, 40);
}

/** Membership numbers look like BNAK-M000123. */
export function looksLikeReferral(input: string): boolean {
  return /^BNAK-?M-?\d{3,}$/.test(normalizeReferral(input));
}

export function referralCommission(programme: keyof typeof REFERRAL_RATES, amount: number): number {
  return Math.round(amount * REFERRAL_RATES[programme]) / 100;
}

export function nextCommissionStatus(status: string): CommissionStatus | null {
  const index = COMMISSION_STATUSES.indexOf(status as CommissionStatus);
  return index >= 0 && index < COMMISSION_STATUSES.length - 1 ? COMMISSION_STATUSES[index + 1] ?? null : null;
}

export function referralUrl(origin: string, path: "/join" | "/biashara-monday" | "/resources", code: string): string {
  const url = new URL(path, origin);
  url.searchParams.set("ref", code);
  return url.toString();
}

export const REFERRER_INVALID_MESSAGE = "That referrer is not an active BNAK member. Check the membership number, or choose No.";

export function isReferrerInvalidError(message: string | undefined): boolean {
  return !!message && message.includes("REFERRER_INVALID");
}

/** Remember a ?ref= code from any shared link for the next registration form. */
export function captureReferralFromUrl(): void {
  if (typeof window === "undefined") return;
  const ref = normalizeReferral(new URLSearchParams(window.location.search).get("ref"));
  if (ref && looksLikeReferral(ref)) {
    try { window.localStorage.setItem(REFERRAL_STORAGE_KEY, ref); } catch { /* storage unavailable */ }
  }
}

export function storedReferral(): string {
  if (typeof window === "undefined") return "";
  try { return window.localStorage.getItem(REFERRAL_STORAGE_KEY) ?? ""; } catch { return ""; }
}
