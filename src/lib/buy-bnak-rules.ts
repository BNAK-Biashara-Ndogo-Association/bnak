export const BUY_BNAK_COPY = {
  title: "BUY BNAK – SUPPORT LOCAL, GROW KENYA",
  proud: "PROUD BNAK MEMBER",
  duty: "SUPPORTING LOCAL BUSINESSES IS A PATRIOTIC DUTY.",
  together: "BUY FROM EACH OTHER. GROW TOGETHER.",
  message: "Supporting Kenyan small businesses is more than a purchase; it is an investment in our people, our jobs and our nation. Make buying local a patriotic habit.",
} as const;

export const POSTER_FORMATS = {
  share: { width: 1080, height: 1350 },
  a4: { width: 2480, height: 3508, pdfWidth: 595.28, pdfHeight: 841.89 },
  sticker: { width: 1748, height: 1748, pdfWidth: 419.53, pdfHeight: 419.53 },
} as const;

export type BuyBnakProfile = {
  businessName: string;
  memberNumber: string;
  location?: string;
  status?: string;
};

export type CampaignMembershipRow = {
  business_name: string | null;
  registered_business_name: string | null;
  full_name: string;
  bnak_member_number: string | null;
};

export function campaignBusinessName(row: CampaignMembershipRow): string {
  return row.registered_business_name?.trim() || row.business_name?.trim() || row.full_name.trim();
}

export function normalizeBuyBnakMemberNumber(value: string): string | null {
  const normalized = value.trim().toUpperCase();
  return /^BNAK-M\d{6,}$/.test(normalized) ? normalized : null;
}

export function buyBnakProfilePath(memberNumber: string): string {
  const normalized = normalizeBuyBnakMemberNumber(memberNumber);
  if (!normalized) throw new Error("A valid BNAK member number is required.");
  return `/buy-bnak/${normalized}`;
}

export function buyBnakProfileUrl(origin: string, memberNumber: string): string {
  return new URL(buyBnakProfilePath(memberNumber), origin).toString();
}

export function canGenerateBuyBnak(profile: BuyBnakProfile | null): boolean {
  return Boolean(profile?.businessName.trim() && normalizeBuyBnakMemberNumber(profile.memberNumber));
}

export function buyBnakShareText(profile: BuyBnakProfile, profileUrl: string): string {
  return `${BUY_BNAK_COPY.title}\n\n${profile.businessName} · ${profile.memberNumber}\n\n${BUY_BNAK_COPY.message}\n\n${profileUrl}`;
}

export function buyBnakFileName(memberNumber: string, suffix: string, extension: "pdf" | "png"): string {
  const normalized = normalizeBuyBnakMemberNumber(memberNumber);
  if (!normalized) throw new Error("A valid BNAK member number is required.");
  return `${normalized.toLowerCase()}-buy-bnak-${suffix}.${extension}`;
}
