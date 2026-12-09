const MICRO_BUSINESS_DISCOUNT = 150;

export function membershipDiscount(code: string, membershipType: string, renewal: boolean): number | null {
  const normalized = code.trim().toUpperCase();
  if (!normalized) return 0;
  return normalized === "BNAK-GITHURAI" && membershipType === "micro" && !renewal
    ? MICRO_BUSINESS_DISCOUNT
    : null;
}
