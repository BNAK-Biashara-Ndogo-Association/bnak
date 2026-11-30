import { z } from "zod";

import { KENYA_PHONE, normalizePhone } from "@/lib/form-rules";
import { COUNTIES } from "@/lib/site-data";

export const LOAN_DOCUMENT_TYPES = ["identity", "statement", "registration", "other"] as const;
export const LOAN_FILE_TYPES = ["application/pdf", "image/jpeg", "image/png", "image/webp"];
export const LOAN_MAX_FILE_BYTES = 10 * 1024 * 1024;
export const loanDocumentSchema = z.object({
  path: z.string().max(500).regex(/^[0-9a-f-]{36}\/loans\/[0-9a-f-]{36}\.(pdf|jpg|png|webp)$/i, "Upload a valid account document"),
  name: z.string().trim().min(1).max(150),
  kind: z.enum(LOAN_DOCUMENT_TYPES),
});

export const professionalLoanSchema = z.object({
  submissionId: z.string().uuid(),
  fullName: z.string().trim().min(2, "Enter your full name").max(100),
  email: z.string().trim().email("Enter a valid email address").max(255),
  memberNumber: z.string().trim().max(30).refine((v) => !v || /^(BNAK-M\d{6,}|5\d{5,})$/.test(v), "Use your BNAK-M number, or leave blank"),
  idNumber: z.string().trim().regex(/^\d{6,9}$/, "Enter a national ID number of 6–9 digits"),
  phone: z.string().trim().max(20).refine((v) => KENYA_PHONE.test(normalizePhone(v)), "Enter a Kenyan mobile number"),
  county: z.string().refine((v) => COUNTIES.includes(v), "Choose your county"),
  constituency: z.string().trim().min(2, "Enter your constituency").max(80),
  ward: z.string().trim().min(2, "Enter your ward").max(80),
  estate: z.string().trim().min(2, "Enter your estate or market").max(120),
  businessName: z.string().trim().min(2, "Enter your business name").max(120),
  businessType: z.string().trim().min(2, "Choose your business category").max(60),
  yearsOperating: z.coerce.number().min(0).max(100),
  monthlySales: z.coerce.number().min(0).max(100_000_000),
  monthlyExpenses: z.coerce.number().min(0).max(100_000_000),
  existingMonthlyRepayments: z.coerce.number().min(0).max(100_000_000),
  amount: z.coerce.number().min(1000, "Minimum loan is KSh 1,000").max(10_000_000, "Maximum loan is KSh 10,000,000"),
  months: z.coerce.number().int("Use a whole number of months").min(1).max(60),
  purpose: z.string().trim().min(10, "Describe the purpose in at least 10 characters").max(1000),
  repaymentSource: z.string().trim().min(2, "Describe how you will repay the loan").max(120),
  documents: z.array(loanDocumentSchema).max(5),
  consent: z.literal(true, { errorMap: () => ({ message: "Consent is required before submission" }) }),
  declaration: z.literal(true, { errorMap: () => ({ message: "Confirm the declaration before submission" }) }),
});

export function loanReference(id: string) {
  return `BNAK-L-${id.replace(/-/g, "").toUpperCase()}`;
}

export function validLoanFileHeader(bytes: Uint8Array, type: string) {
  if (type === "application/pdf") return String.fromCharCode(...bytes.slice(0, 5)) === "%PDF-";
  if (type === "image/jpeg") return bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255;
  if (type === "image/png") return [137, 80, 78, 71, 13, 10, 26, 10].every((value, i) => bytes[i] === value);
  if (type === "image/webp") return String.fromCharCode(...bytes.slice(0, 4)) === "RIFF" && String.fromCharCode(...bytes.slice(8, 12)) === "WEBP";
  return false;
}

export type ProfessionalLoanInput = z.input<typeof professionalLoanSchema>;
export type LoanDocument = z.infer<typeof loanDocumentSchema>;