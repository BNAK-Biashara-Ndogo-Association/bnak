import { looksLikeReferral } from "@/lib/referral-rules";
import { z } from "zod";
import { GENDER_OPTIONS, isKenyanPhone } from "@/lib/form-rules";

export const EVENT_AGE_BRACKETS = ["Under 18", "18–24", "25–34", "35–44", "45–54", "55–64", "65+"] as const;
export const EVENT_ATTENDANCE_TYPES = ["physical", "online"] as const;

export const EVENT_CATEGORIES = ["individual", "corporate", "group"] as const;
export type EventFees = { event_key: string; is_free: boolean; individual_fee: number | null; corporate_fee: number | null; group_fee: number | null };

export function eventFee(fees: EventFees | undefined, category: typeof EVENT_CATEGORIES[number]): number | null {
  if (!fees) return null;
  if (fees.is_free) return 0;
  return fees[`${category}_fee`];
}

export const eventRegistrationSchema = z.object({
  eventKey: z.string().min(1),
  fullName: z.string().trim().min(2, "Enter your name").max(100),
  email: z.string().trim().email("Enter your email").max(255),
  phone: z.string().trim().refine(isKenyanPhone, "Enter a Kenyan mobile number"),
  category: z.enum(EVENT_CATEGORIES),
  organisation: z.string().trim().max(120),
  attendees: z.coerce.number().int().min(1).max(1000),
  gender: z.enum(GENDER_OPTIONS, { message: "Choose Male or Female" }),
  ageBracket: z.enum(EVENT_AGE_BRACKETS, { message: "Choose your age bracket" }),
  county: z.string().trim().min(2, "Choose your county").max(60),
  constituency: z.string().trim().min(2, "Enter your constituency").max(80),
  ward: z.string().trim().min(2, "Enter your ward").max(80),
  businessType: z.string().trim().min(2, "Choose your business type").max(80),
  isMember: z.boolean(),
  memberNumber: z.string().trim().max(30).default(""),
  attendanceType: z.enum(EVENT_ATTENDANCE_TYPES, { message: "Choose physical or online attendance" }),
  updatesConsent: z.boolean(),
  termsAccepted: z.literal(true, { message: "Accept the BNAK Platform Terms & Conditions" }),
  companyWebsite: z.string().max(500).optional(),
  referredByMember: z.boolean().optional(),
  referralInput: z.string().trim().max(40).optional(),
}).refine((v) => !v.referredByMember || looksLikeReferral(v.referralInput ?? ""), { path: ["referralInput"], message: "Enter the referring member’s Membership Number or choose No." }).refine((data) => !data.isMember || data.memberNumber.length >= 3, { path: ["memberNumber"], message: "Enter your BNAK membership number" }).refine((data) => data.category !== "corporate" || data.organisation.length >= 2, { path: ["organisation"], message: "Enter your organisation" });

/** Columns shared by free and paid event registrations. */
export function eventRegistrationProfile(input: z.infer<typeof eventRegistrationSchema>) {
  return {
    gender: input.gender, age_bracket: input.ageBracket, county: input.county, constituency: input.constituency, ward: input.ward,
    business_type: input.businessType, is_bnak_member: input.isMember, member_number: input.isMember ? input.memberNumber : null,
    attendance_type: input.attendanceType, updates_consent: input.updatesConsent, terms_accepted: input.termsAccepted,
    referral_input: input.referralInput?.trim() || null,
  };
}
