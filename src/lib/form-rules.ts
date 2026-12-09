// Shared validation rules for the site's two forms.
// Browser-safe: imported by both the forms UI and the server functions.

import { z } from "zod";
import { looksLikeReferral, normalizeReferral } from "@/lib/referral-rules";

/** Kenyan mobile numbers: 07xx xx xx xx, 01xx xx xx xx, or +2547xx / +2541xx. */
export const KENYA_PHONE = /^(?:\+?254|0)(?:7|1)\d{8}$/;

/** Drop the spaces, dashes and brackets people type into a phone field. */
export function normalizePhone(value: string): string {
  return value.replace(/[\s\-()]/g, "");
}

export function isKenyanPhone(value: string): boolean {
  return KENYA_PHONE.test(normalizePhone(value));
}

export const MEMBERSHIP_TYPES = ["genz", "micro", "farmers", "sme", "startup", "growth", "enterprise", "coordinator"] as const;
export const ID_TYPES = ["National ID", "Passport", "Alien ID"] as const;

export const GENDER_OPTIONS = ["Female", "Male"] as const;
export const AGE_OPTIONS = ["18–24", "25–35", "36–45", "46–60", "60+"] as const;

const phoneField = (label: string) =>
  z
    .string()
    .trim()
    .max(20, label)
    .refine(isKenyanPhone, label);

const membershipEmail = z.string().trim().min(1, "Enter an email address").email("Enter a valid email address").max(255);

/** Step 1: About you. Collect the identity number instead of identity photos. */
function aboutSchema(assisted: boolean) {
  return z.object({
    fullName: z.string().trim().max(100, "Use 100 characters or fewer for both names").refine((name) => /\S\s+\S/.test(name), "Enter your first and second names"),
    phone: phoneField("Use a Kenyan number, e.g. 0712 345 678"),
    email: assisted ? z.union([membershipEmail, z.string().trim().pipe(z.literal(""))]).default("") : membershipEmail,
    country: z.literal("Kenya", { message: "Kenya KYC is for Kenyan citizens. Other EAC citizens use “Other EAC Country”." }),
    gender: z.enum(GENDER_OPTIONS, { message: "Choose Male or Female" }),
    ageGroup: z.enum(AGE_OPTIONS, { message: "Choose your age bracket" }),
    idType: z.enum(ID_TYPES, { message: "Choose your ID type" }),
    idNumber: z.string().trim().min(1, "Enter your ID or passport number").max(40),
    idFrontPath: z.string().optional(),
    idBackPath: z.string().optional(),
  })
  .superRefine((v, ctx) => {
    const pattern = v.idType === "National ID" ? /^\d{6,9}$/ : v.idType === "Passport" ? /^[A-Za-z0-9]+$/ : /^\d+$/;
    if (!pattern.test(v.idNumber)) ctx.addIssue({ code: "custom", path: ["idNumber"], message: v.idType === "National ID" ? "Enter your national ID number (6–9 digits)" : v.idType === "Passport" ? "Enter your passport number using letters and digits" : "Enter your Alien ID number using digits only" });
  });
}

export const stepAboutSchema = aboutSchema(false);
export const assistedAboutSchema = aboutSchema(true);

export const stepBusinessSchema = z.object({
  businessName: z.string({ required_error: "Enter your business name" }).trim().min(1, "Enter your business name").max(120),
  businessType: z.string().trim().min(2, "Choose your business category").max(60),
  premises: z.string().trim().min(2, "Choose where you work").max(40),
  county: z.string().trim().min(2, "Choose your county").max(60),
  constituency: z.string().trim().min(2, "Enter your constituency").max(80),
  ward: z.string().trim().min(2, "Enter your ward").max(80),
  estate: z.string().trim().max(80).refine((value) => value.length !== 1, "Enter at least 2 characters for your estate, village or market").optional(),
  interests: z.array(z.string().max(40)).max(20).optional(),
});

export const stepPackageSchema = z.object({ membershipType: z.enum(MEMBERSHIP_TYPES) });

export const TURNOVER_RANGES = ["Below KSh 50,000", "KSh 50,000–100,000", "KSh 100,001–250,000", "KSh 250,001–500,000", "KSh 500,001–1,000,000", "Above KSh 1,000,000"] as const;

const businessRegistrationFieldsSchema = z.object({
  turnoverRange: z.enum(TURNOVER_RANGES, { message: "Select your monthly business turnover range" }),
  membershipType: z.enum(MEMBERSHIP_TYPES),
  registeredBusinessName: z.string().trim().max(120).optional(),
  registrationNumber: z.string().trim().max(80).optional(),
  certificatePath: z.string().max(500).optional(),
  farmingType: z.string().trim().max(200).optional(),
  coordinatorArea: z.string().trim().max(120).optional(),
  coordinatorRole: z.string().trim().max(120).optional(),
});

export const businessKycSchema = businessRegistrationFieldsSchema.pick({ turnoverRange: true, registeredBusinessName: true, registrationNumber: true });

export const businessRegistrationSchema = businessRegistrationFieldsSchema.superRefine((value, ctx) => {
  if (value.membershipType === "coordinator") {
    if (!value.coordinatorArea?.trim()) ctx.addIssue({ code: "custom", path: ["coordinatorArea"], message: "Enter the area you cover" });
    if (!value.coordinatorRole?.trim()) ctx.addIssue({ code: "custom", path: ["coordinatorRole"], message: "Enter your role" });
  }
  if (value.membershipType === "farmers" && !value.farmingType?.trim()) ctx.addIssue({ code: "custom", path: ["farmingType"], message: "Select or list your type of farming" });
});

const remainingMembershipSchema = stepBusinessSchema.merge(stepPackageSchema).and(businessRegistrationSchema).and(z.object({
  /** Stable across retries and devices, preventing duplicate KYC applications. */
  submissionId: z.string().uuid().optional(),
}));

export const membershipSchema = stepAboutSchema.and(remainingMembershipSchema);
export const phoneMembershipSchema = assistedAboutSchema.and(remainingMembershipSchema);
export const assistedMembershipSchema = phoneMembershipSchema.and(z.object({
  referralInput: z.string().trim().max(40).transform(normalizeReferral)
    .refine((value) => !value || looksLikeReferral(value), "Enter a BNAK member number, for example BNAK-M000123.")
    .optional(),
}));

export const contactSchema = z.object({
  name: z.string().trim().min(2, "Enter your name").max(100, "Name must be under 100 characters"),
  email: z.string().trim().email("Enter a valid email address").max(255),
  phone: z.union([z.literal(""), phoneField("Use a Kenyan number, e.g. 0712 345 678")]),
  subject: z.string().trim().min(2, "Tell us what this is about").max(120),
  message: z
    .string()
    .trim()
    .min(10, "Tell us a little more (at least 10 characters)")
    .max(2000, "Message must be under 2000 characters"),
  companyWebsite: z.string().max(500).optional(),
});

export const loanSchema = z.object({
  fullName: z.string().trim().min(2, "Enter your full name").max(100),
  memberNumber: z.union([z.literal(""), z.string().trim().regex(/^5\d{5,}$/, "Member numbers start from 500001")]),
  idNumber: z.string().trim().regex(/^\d{6,9}$/, "Enter your national ID number (6–9 digits)"),
  phone: phoneField("Use a Kenyan number, e.g. 0711 422 163"),
  county: z.string().trim().min(2, "Choose your county").max(60),
  businessName: z.string().trim().min(2, "Enter your business name").max(120),
  monthlySales: z.coerce.number({ message: "Enter a number" }).min(0, "Enter a number").max(100_000_000),
  amount: z.coerce.number({ message: "Enter an amount" }).min(1000, "Minimum loan is KSh 1,000").max(10_000_000, "Maximum is KSh 10,000,000"),
  months: z.coerce.number().int().min(1, "Choose a repayment period").max(60),
  purpose: z.string().trim().min(10, "Tell us what the loan is for (at least 10 characters)").max(1000),
  companyWebsite: z.string().max(500).optional(),
});

export const agentSchema = z.object({
  fullName: z.string().trim().min(2, "Enter your full name").max(100),
  idNumber: z.string().trim().regex(/^\d{6,9}$/, "Enter your national ID number (6–9 digits)"),
  phone: phoneField("Use a Kenyan number, e.g. 0711 422 163"),
  county: z.string().trim().min(2, "Choose your county").max(60),
  location: z.string().trim().min(2, "Enter your shop location").max(120),
  shopType: z.string().trim().min(2, "Choose your shop type").max(60),
  floatAmount: z.string().trim().min(1, "Choose your starting float").max(40),
  companyWebsite: z.string().max(500).optional(),
});

export type LoanInput = z.input<typeof loanSchema>;
export type AgentInput = z.input<typeof agentSchema>;

export function validateWith<T extends z.ZodTypeAny>(schema: T, values: unknown) {
  const parsed = schema.safeParse(values);
  if (parsed.success) return { ok: true as const, errors: {} as FieldErrors };
  return { ok: false as const, errors: formatIssues(parsed.error) };
}

export type MembershipInput = z.input<typeof membershipSchema>;
export type ContactInput = z.input<typeof contactSchema>;

export type FieldErrors = Record<string, string>;

/** Flatten a ZodError into `{ fieldName: first message }`. */
export function formatIssues(error: z.ZodError): FieldErrors {
  const out: FieldErrors = {};
  for (const issue of error.issues) {
    const key = String(issue.path[0] ?? "form");
    if (!(key in out)) out[key] = issue.message;
  }
  return out;
}

/** Validate without throwing, so the UI can show messages per field. */
export function validateMembership(values: unknown, assisted = false, phoneAccount = false) {
  const parsed = (assisted ? assistedMembershipSchema : phoneAccount ? phoneMembershipSchema : membershipSchema).safeParse(values);
  if (parsed.success) return { ok: true as const, data: parsed.data, errors: {} as FieldErrors };
  return { ok: false as const, data: undefined, errors: formatIssues(parsed.error) };
}

export function validateContact(values: unknown) {
  const parsed = contactSchema.safeParse(values);
  if (parsed.success) return { ok: true as const, data: parsed.data, errors: {} as FieldErrors };
  return { ok: false as const, data: undefined, errors: formatIssues(parsed.error) };
}
