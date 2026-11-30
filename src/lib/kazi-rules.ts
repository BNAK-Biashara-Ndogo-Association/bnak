import { z } from "zod";
import { isKenyanPhone } from "@/lib/form-rules";

export const KAZI_MAX_LISTINGS = 5;
export const KAZI_PACKAGES = [
  { id: "county", name: "County KAZI Partner", monthlyFee: 1000, coverage: "One registered county" },
  { id: "national", name: "National KAZI Partner", monthlyFee: 2000, coverage: "All 47 counties" },
] as const;

export type KaziTier = (typeof KAZI_PACKAGES)[number]["id"];

export function kaziMonthlyFee(tier: KaziTier): number {
  return KAZI_PACKAGES.find((item) => item.id === tier)?.monthlyFee ?? 0;
}

export function kaziTierName(tier: string): string {
  return KAZI_PACKAGES.find((item) => item.id === tier)?.name ?? "KAZI Partner";
}

/** Initial coverage must match the paid partner application; County can later move upward only. */
export function kaziTargetAllowed(input: { partnerTier: string; currentTier?: string | undefined; targetTier: KaziTier }): boolean {
  if (!input.currentTier) return input.targetTier === input.partnerTier;
  return input.targetTier === input.currentTier || (input.currentTier === "county" && input.targetTier === "national");
}

export function kaziSubscriptionStatus(input: { status: string; current_period_end: string | null }, now = new Date()): "PENDING" | "ACTIVE" | "EXPIRED" | "SUSPENDED" {
  if (input.status === "suspended") return "SUSPENDED";
  if (input.status !== "active" || !input.current_period_end) return "PENDING";
  return new Date(input.current_period_end).getTime() > now.getTime() ? "ACTIVE" : "EXPIRED";
}

export function kaziCanAddListing(currentCount: number): boolean {
  return currentCount >= 0 && currentCount < KAZI_MAX_LISTINGS;
}

export function kaziCommissionAmount(saleAmount: number, type: "percentage" | "fixed", value: number): number {
  if (!Number.isFinite(saleAmount) || saleAmount <= 0 || !Number.isFinite(value) || value <= 0) return 0;
  return Math.round((type === "percentage" ? saleAmount * value / 100 : value) * 100) / 100;
}

export function kaziReferralUrl(origin: string, code: string): string {
  const url = new URL("/kazi", origin);
  url.searchParams.set("ref", code);
  return url.toString();
}

export function kaziCommissionLabel(type: string, value: number): string {
  if (!(value > 0)) return "No commission";
  return type === "percentage" ? `${value}% commission` : `KSh ${value.toLocaleString("en-KE")} commission`;
}

export const kaziPaymentSchema = z.object({
  partnerApplicationId: z.string().uuid(),
  targetTier: z.enum(["county", "national"]),
  phone: z.string().trim().max(20).refine(isKenyanPhone, "Enter a valid Kenyan M-Pesa phone number"),
}).strict();

/** Chat with Partner is always on; these are optional extra channels a partner may offer. */
export const KAZI_CONTACT_CHANNELS = [
  { type: "whatsapp", label: "WhatsApp" }, { type: "phone", label: "Phone call" }, { type: "sms", label: "SMS" }, { type: "email", label: "Email" },
] as const;
export type KaziContactChannel = { type: (typeof KAZI_CONTACT_CHANNELS)[number]["type"]; value: string };
export const kaziContactChannelSchema = z.object({
  type: z.enum(["whatsapp", "phone", "sms", "email"]),
  value: z.string().trim().min(3).max(160),
}).strict().superRefine((c, ctx) => {
  const ok = c.type === "email" ? z.string().email().safeParse(c.value).success : isKenyanPhone(c.value);
  if (!ok) ctx.addIssue({ code: "custom", path: ["value"], message: c.type === "email" ? "Enter a valid email" : "Enter a valid Kenyan phone number" });
});

export function kaziContactHref(channel: KaziContactChannel): string {
  const digits = channel.value.replace(/\D/g, "").replace(/^0/, "254");
  switch (channel.type) {
    case "whatsapp": return `https://wa.me/${digits}`;
    case "phone": return `tel:+${digits}`;
    case "sms": return `sms:+${digits}`;
    case "email": return `mailto:${channel.value}`;
  }
}

export const kaziMessageSchema = z.object({
  listingId: z.string().uuid(),
  memberId: z.string().uuid().nullable().default(null),
  body: z.string().trim().min(1, "Type a message").max(1000),
}).strict();

export const kaziListingSchema = z.object({
  id: z.string().uuid(),
  partnerApplicationId: z.string().uuid(),
  title: z.string().trim().min(2, "Enter a product or service name").max(140),
  kind: z.enum(["product", "service"]),
  description: z.string().trim().min(10, "Describe the offer in at least 10 characters").max(1600),
  price: z.number().finite().positive("Enter a price greater than zero").max(100000000),
  offersCommission: z.boolean().default(true),
  commissionType: z.enum(["percentage", "fixed"]),
  commissionValue: z.number().finite().min(0),
  imagePath: z.string().trim().min(5).max(400),
  stockQuantity: z.number().int("Stock must be a whole number").min(0).max(10000000).nullable().default(null),
  priceUnit: z.string().trim().max(60).nullable().default(null),
  availability: z.string().trim().max(200).nullable().default(null),
  serviceDetails: z.string().trim().max(400).nullable().default(null),
  salesVerification: z.string().trim().min(5, "Explain how successful sales will be verified").max(800),
  paymentTerms: z.string().trim().min(5, "Explain when and how commission is paid").max(800),
  contactChannels: z.array(kaziContactChannelSchema).max(4).default([]),
}).strict().refine((value) => !value.offersCommission || value.commissionValue > 0, {
  path: ["commissionValue"], message: "Enter a commission greater than zero",
}).refine((value) => !value.offersCommission || value.commissionType !== "percentage" || value.commissionValue <= 100, {
  path: ["commissionValue"], message: "Percentage commission cannot exceed 100",
}).superRefine((value, ctx) => {
  if (value.kind === "product") {
    if (value.stockQuantity === null) ctx.addIssue({ code: "custom", path: ["stockQuantity"], message: "Enter the stock quantity available" });
    if (!value.priceUnit) ctx.addIssue({ code: "custom", path: ["priceUnit"], message: "Enter the selling unit, e.g. per piece or per kg" });
  } else {
    if (!value.availability || value.availability.length < 2) ctx.addIssue({ code: "custom", path: ["availability"], message: "Enter when the service is available" });
    if (!value.serviceDetails || value.serviceDetails.length < 2) ctx.addIssue({ code: "custom", path: ["serviceDetails"], message: "Enter the service details, e.g. duration or coverage" });
  }
});

/** GOODS listings keep stock and unit; SERVICES listings keep availability and service details. */
export function kaziListingKindFields(value: { kind: "product" | "service"; stockQuantity: number | null; priceUnit: string | null; availability: string | null; serviceDetails: string | null }) {
  return value.kind === "product"
    ? { stock_quantity: value.stockQuantity, price_unit: value.priceUnit, availability: null, service_details: null }
    : { stock_quantity: null, price_unit: null, availability: value.availability, service_details: value.serviceDetails };
}

export const KAZI_CATEGORIES = [
  { kind: "product", label: "GOODS" },
  { kind: "service", label: "SERVICES" },
] as const;

export const kaziSaleSchema = z.object({
  listingId: z.string().uuid(),
  referralCode: z.string().trim().toUpperCase().regex(/^KAZI-[A-Z0-9]{10}$/, "Enter a valid KAZI referral code"),
  saleReference: z.string().trim().min(3, "Enter the sale or receipt reference").max(120),
  saleAmount: z.number().finite().positive("Enter the confirmed sale amount").max(100000000),
}).strict();

export const kaziListingReviewSchema = z.object({
  id: z.string().uuid(),
  status: z.enum(["pending", "approved", "rejected", "suspended"]),
  notes: z.string().trim().max(2000).default(""),
}).strict();

type FilterableListing = { kind: string; title: string; description: string; partner_name: string; price: number; county: string | null; stock_quantity: number | null; availability: string | null };
export function filterKaziListings<T extends FilterableListing>(items: T[], f: { kind: string; search: string; maxPrice: number | null; location: string; inStockOnly: boolean; availability: string }): T[] {
  const q = f.search.trim().toLowerCase();
  const avail = f.availability.trim().toLowerCase();
  return items.filter((item) => item.kind === f.kind
    && (!q || `${item.title} ${item.description} ${item.partner_name} ${item.county ?? "All Kenya"}`.toLowerCase().includes(q))
    && (f.maxPrice === null || !Number.isFinite(f.maxPrice) || item.price <= f.maxPrice)
    && (!f.location || (item.county ?? "").trim().toLowerCase() === f.location.trim().toLowerCase())
    && (!f.inStockOnly || (item.stock_quantity ?? 0) > 0)
    && (!avail || (item.availability ?? "").toLowerCase().includes(avail)));
}
