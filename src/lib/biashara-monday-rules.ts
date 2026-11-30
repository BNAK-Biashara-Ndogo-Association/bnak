import { looksLikeReferral } from "@/lib/referral-rules";
import { z } from "zod";
import { isKenyanPhone } from "@/lib/form-rules";

export const BIASHARA_MONDAY_FEE = 1000;
export const BIASHARA_MONDAY_VENUE = "The Tide, Kiambu Town";
export const BIASHARA_MONDAY_TAGLINE = "Your Business. Your Monday. Your Next Move.";
export const MONDAY_TOPICS = [
  "Choosing the right business", "Business ideas", "Starting with little capital", "Marketing", "Pricing",
  "Finance", "Digital business", "Growth", "Skills", "Education", "Future career choices",
  "How to Start an Export & Import Business",
] as const;
export const MATERIAL_KINDS = { notes: "Lesson notes", guide: "Guide", template: "Template", exercise: "Practical exercise" } as const;
export type MaterialKind = keyof typeof MATERIAL_KINDS;

export function mondayReference(id: string): string {
  return `BNAK-BM-${id.replaceAll("-", "").slice(0, 8).toUpperCase()}`;
}

export function isMondayDate(isoDate: string): boolean {
  const d = new Date(`${isoDate}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.getUTCDay() === 1;
}

export const mondayRegistrationSchema = z.object({
  registrationId: z.string().uuid(),
  sessionId: z.string().uuid(),
  fullName: z.string().trim().min(2, "Full name is required").max(120),
  phone: z.string().trim().max(20).refine(isKenyanPhone, "Enter a valid Kenyan M-Pesa phone number"),
  email: z.string().trim().email("Enter a valid email").max(160),
  referredByMember: z.boolean().optional(),
  referralInput: z.string().trim().max(40).optional(),
}).strict().refine((v) => !v.referredByMember || looksLikeReferral(v.referralInput ?? ""), { path: ["referralInput"], message: "Enter the referring member’s Membership Number or choose No." });
