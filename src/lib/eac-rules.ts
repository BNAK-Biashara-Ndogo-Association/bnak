import { z } from "zod";
import { AGE_OPTIONS, GENDER_OPTIONS, TURNOVER_RANGES } from "./form-rules";

export const EAC_COUNTRIES = ["Uganda", "Tanzania", "Rwanda", "Burundi", "South Sudan", "DR Congo", "Somalia"] as const;

export const EAC_PACKAGES = [
  { id: "basic", name: "Basic", amount: 1000, description: "Mama mboga, hawkers, bodaboda and micro businesses.", perks: ["KYC and document assistance", "BNAK membership certificate", "Trainings and market linkages"] },
  { id: "standard", name: "Standard", amount: 2500, description: "Established or single-branch EAC SMEs.", perks: ["Everything in Basic", "Business permit and registration guidance", "Finance and loan introductions"] },
  { id: "above_standard", name: "Above Standard", amount: 5000, description: "EAC SMEs above Standard, including businesses with more than one branch in Kenya.", perks: ["Everything in Standard", "Multi-branch registration support", "Priority partner and trade-fair access"] },
] as const;
export type EacPackageId = (typeof EAC_PACKAGES)[number]["id"];

export const EAC_BUSINESS_TYPES = [
  { id: "mama_mboga", label: "Mama mboga / grocery stall", micro: true },
  { id: "hawker", label: "Hawker / street vendor", micro: true },
  { id: "bodaboda", label: "Bodaboda / transport", micro: true },
  { id: "micro", label: "Other micro business", micro: true },
  { id: "retail_shop", label: "Retail shop", micro: false },
  { id: "wholesale", label: "Wholesale / distribution", micro: false },
  { id: "services", label: "Services", micro: false },
  { id: "manufacturing", label: "Manufacturing / processing", micro: false },
  { id: "other_sme", label: "Other established SME", micro: false },
] as const;

export const EAC_ID_TYPES = ["Passport", "National ID", "Other / none available"] as const;
export const eacPhoneSchema = z.string().trim().regex(/^\+?\d[\d\s-]{7,18}$/, "Enter a valid phone number");
export const EAC_DOCUMENT_KINDS = ["passport", "national_id", "business_permit", "registration_certificate", "other"] as const;
export const EAC_DOCUMENT_LABELS: Record<(typeof EAC_DOCUMENT_KINDS)[number], string> = {
  passport: "Passport", national_id: "National ID", business_permit: "Business Permit", registration_certificate: "Registration Certificate", other: "Other document",
};

export function eacPackage(id: string) {
  return EAC_PACKAGES.find((item) => item.id === id) ?? null;
}

/** Recommends a package from KYC data: more than one Kenya branch → Above Standard; micro trades with one branch → Basic; otherwise Standard. */
export function recommendEacPackage(input: { businessType: string; branches: number }): EacPackageId {
  if (input.branches > 1) return "above_standard";
  const type = EAC_BUSINESS_TYPES.find((item) => item.id === input.businessType);
  return type?.micro ? "basic" : "standard";
}

export function eacReference(id: string): string {
  return `BNAK-EAC-${id.replaceAll("-", "").slice(0, 8).toUpperCase()}`;
}

const text = (label: string, max = 120) => z.string().trim().min(2, `${label} is required`).max(max);
const documentSchema = z.object({
  path: z.string().regex(/^[0-9a-f-]{36}\/eac\/[0-9a-f-]{36}\.(pdf|jpg|png|webp)$/),
  name: z.string().max(150),
  kind: z.enum(EAC_DOCUMENT_KINDS),
});

export const eacApplicationSchema = z.object({
  submissionId: z.string().uuid(),
  fullName: text("Full name"),
  email: z.union([z.string().trim().email("Enter a valid email").max(255), z.literal("")]),
  phone: eacPhoneSchema,
  country: z.enum(EAC_COUNTRIES, { message: "Choose your EAC country" }),
  citizenConfirmed: z.literal(true, { message: "Confirm you are a citizen of the country you selected. You can only register from your own country." }),
  region: text("Region / Province / District"),
  town: text("Town"),
  gender: z.enum(GENDER_OPTIONS, { message: "Choose Male or Female" }),
  ageGroup: z.enum(AGE_OPTIONS, { message: "Choose your age bracket" }),
  idType: z.enum(EAC_ID_TYPES),
  idNumber: z.string().trim().max(40).optional(),
  businessName: text("Business name"),
  businessType: z.enum(EAC_BUSINESS_TYPES.map((item) => item.id) as [string, ...string[]], { message: "Choose your type of business" }),
  turnoverRange: z.enum(TURNOVER_RANGES, { message: "Select your monthly business turnover range" }),
  kenyaCounty: text("Kenya county", 60),
  kenyaConstituency: text("Constituency", 80),
  kenyaWard: text("Ward", 80),
  kenyaLocation: text("Estate / market", 160),
  branches: z.coerce.number().int().min(1, "At least 1 branch").max(500),
  yearsOperating: z.coerce.number().min(0).optional(),
  documents: z.array(documentSchema).max(8),
  documentsMissing: z.boolean(),
  documentsNote: z.string().trim().max(500).optional(),
  package: z.enum(["basic", "standard", "above_standard"]),
  disclaimerAccepted: z.literal(true, { message: "Please confirm you understand the service terms" }),
});

export type EacApplicationInput = z.infer<typeof eacApplicationSchema>;
