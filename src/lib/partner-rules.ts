import { z } from "zod";
import { isKenyanPhone } from "@/lib/form-rules";
import { COUNTIES, PARTNERSHIP_FEES } from "@/lib/site-data";

export type PartnerTier = (typeof PARTNERSHIP_FEES)[number]["id"];

export function partnerFee(tier: PartnerTier): number {
  const fee = PARTNERSHIP_FEES.find((f) => f.id === tier);
  if (!fee) throw new Error("Unknown partner package");
  return fee.amount;
}
export function partnerTierName(tier: string): string {
  return PARTNERSHIP_FEES.find((f) => f.id === tier)?.name ?? "Partner";
}
export function partnerReference(id: string): string {
  return `BNAK-P-${id.replaceAll("-", "").slice(0, 8).toUpperCase()}`;
}

export const COMMISSION_FIELDS = [
  ["products", "Products or services to be promoted"], ["customers", "Target customers"],
  ["location", "Target market / location"], ["conditions", "Conditions for earning commission"],
  ["verification", "How successful sales will be verified"], ["paymentArrangements", "Commission payment arrangements"],
] as const;
const commissionText = z.string().trim().min(1, "This detail is required when choosing Yes").max(1000);
export const commissionProgrammeSchema = z.object({
  products: commissionText, customers: commissionText, location: commissionText,
  type: z.enum(["percentage", "fixed"]), amount: z.number().finite().positive("Enter a commission greater than zero"),
  conditions: commissionText, verification: commissionText, paymentArrangements: commissionText,
}).strict().refine((d) => d.type !== "percentage" || d.amount <= 100, { path: ["amount"], message: "Percentage cannot exceed 100" });
export const commissionReviewSchema = z.object({ id: z.string().uuid(), status: z.enum(["pending", "approved", "rejected"]), notes: z.string().trim().max(2000).default("") }).strict();
export function commissionIsActive(status: string): boolean { return status === "approved"; }

export const partnerApplicationSchema = z.object({
  applicationId: z.string().uuid(),
  companyName: z.string().trim().min(2, "Company name is required").max(160),
  organisationType: z.string().trim().min(2, "Business or organisation type is required").max(120),
  registrationNumber: z.string().trim().min(3, "Registration number is required").max(60),
  contactPerson: z.string().trim().min(2, "Contact person is required").max(120),
  position: z.string().trim().min(2, "Position is required").max(80),
  phone: z.string().trim().max(20).refine(isKenyanPhone, "Enter a valid Kenyan phone number"),
  email: z.string().trim().email("Enter a valid email").max(160),
  // Partners describe their own area(s) of partnership in their own words: no predefined categories.
  areaDescription: z.string().trim().min(10, "Describe your area of partnership in a few words").max(600, "Keep it under 600 characters"),
  tier: z.enum(["county", "national"]),
  county: z.string().optional(),
}).strict().refine((d) => d.tier === "national" || (d.county !== undefined && COUNTIES.includes(d.county)), { message: "Choose the county", path: ["county"] });
export type PartnerApplicationInput = z.infer<typeof partnerApplicationSchema>;

export type PublicPartner = {
  id: string;
  partner_name: string;
  partnership_level: string;
  county: string | null;
  area_of_partnership: string;
  organisation_type: string | null;
};
export type PartnerDirectoryFilters = { name: string; level: string; county: string; area: string; organisationType: string };

export function filterPublicPartners(partners: PublicPartner[], filters: PartnerDirectoryFilters): PublicPartner[] {
  const name = filters.name.trim().toLocaleLowerCase();
  const area = filters.area.trim().toLocaleLowerCase();
  return partners.filter((partner) =>
    (!name || partner.partner_name.toLocaleLowerCase().includes(name)) &&
    (filters.level === "all" || partner.partnership_level === filters.level) &&
    (filters.county === "all" || partner.partnership_level === "national" || partner.county === filters.county) &&
    (!area || partner.area_of_partnership.toLocaleLowerCase().includes(area)) &&
    (filters.organisationType === "all" || partner.organisation_type?.toLocaleLowerCase() === filters.organisationType.toLocaleLowerCase())
  );
}
