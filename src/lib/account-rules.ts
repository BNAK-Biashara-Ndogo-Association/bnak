import { z } from "zod";
import { isKenyanPhone, normalizePhone } from "@/lib/form-rules";
import { EAC_COUNTRIES, EAC_ID_TYPES, eacPhoneSchema } from "@/lib/eac-rules";

export const MIN_PASSWORD_LENGTH = 6;

export const accountContactSchema = z.object({
  fullName: z.string().trim().min(2, "Enter your full name").max(100),
  phone: z.string().trim().refine(isKenyanPhone, "Enter a Kenyan mobile number"),
  email: z.string().trim().email("Enter your own email address").max(255),
});

export const accountPasswordSchema = z.object({
  password: z.string().min(MIN_PASSWORD_LENGTH, "Choose any password with at least 6 characters").max(128),
  confirmPassword: z.string(),
}).refine((data) => data.password === data.confirmPassword, {
  path: ["confirmPassword"], message: "Passwords must match",
});
export const accountSchema = accountContactSchema.and(accountPasswordSchema);
const optionalSignupEmail = z.union([accountContactSchema.shape.email, z.literal("")]);
export const kenyanSignupContactSchema = accountContactSchema.omit({ fullName: true }).extend({ email: optionalSignupEmail });
export const foreignSignupContactSchema = kenyanSignupContactSchema.extend({ phone: eacPhoneSchema });

export function accountPhone(value: string): string | null {
  const number = normalizePhone(value.trim());
  if (isKenyanPhone(number)) return `+254${number.replace(/^\+?254|^0/, "")}`;
  return /^\+[1-9]\d{7,14}$/.test(number) ? number : null;
}

export function verifiedAccountContact(user: { email?: string; email_confirmed_at?: string; phone?: string; phone_confirmed_at?: string } | null | undefined) {
  if (user?.email_confirmed_at && user.email) return { email: user.email.toLowerCase(), phone: null };
  const phone = user?.phone_confirmed_at && user.phone ? accountPhone(user.phone) : null;
  return phone ? { email: null, phone } : null;
}

export const KENYAN_SIGNUP_IDENTITY_KEY = "bnak-kenyan-signup-identity";
export const FOREIGN_SIGNUP_IDENTITY_KEY = "bnak-foreign-signup-identity";
export const FOREIGN_SIGNUP_ID_TYPES = [EAC_ID_TYPES[0], EAC_ID_TYPES[1]] as const;

function signupIdentityFields(year: number) {
  return z.object({
    birthYear: z.string().regex(/^\d{4}$/, "Select your year of birth.")
      .refine((value) => Number(value) <= year - 18 && Number(value) >= year - 120, "Select a valid year of birth."),
  });
}

const signupNamesSchema = z.object({
  firstName: z.string().trim().min(1, "Enter your first name."),
  middleName: z.string().trim().optional(),
  lastName: z.string().trim().min(1, "Enter your last name."),
}).transform(({ firstName, middleName, lastName }) => ({
  fullName: [firstName, middleName, lastName].filter(Boolean).join(" ").replace(/\s+/g, " "),
})).refine(({ fullName }) => fullName.length <= 100, "Use 100 characters or fewer for your full name.");

export function validateKenyanSignupIdentity(input: unknown, year = new Date().getFullYear()) {
  return signupIdentityFields(year).extend({
    idNumber: z.string().trim().regex(/^\d{6,9}$/, "Enter a Kenyan national ID number with 6–9 digits."),
  }).and(signupNamesSchema).safeParse(input);
}

export function validateForeignSignupIdentity(input: unknown, year = new Date().getFullYear()) {
  return signupIdentityFields(year).extend({
    country: z.enum(EAC_COUNTRIES, { message: "Choose your country of citizenship." }),
    idType: z.enum(FOREIGN_SIGNUP_ID_TYPES, { message: "Choose your identity document." }),
    idNumber: z.string().trim().max(40).regex(/^[A-Za-z0-9]+(?:[ -][A-Za-z0-9]+)*$/, "Enter your passport or national ID number."),
  }).and(signupNamesSchema).safeParse(input);
}

export function ownsDocument(userId: string, path: string) {
  const parts = path.split("/");
  return parts.length === 2 && parts[0] === userId && Boolean(parts[1]) && parts[1] !== "." && parts[1] !== "..";
}
