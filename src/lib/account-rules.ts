import { z } from "zod";
import { isKenyanPhone } from "@/lib/form-rules";

export const MIN_PASSWORD_LENGTH = 6;

export const accountContactSchema = z.object({
  fullName: z.string().trim().min(2, "Enter your full name").max(100),
  phone: z.string().trim().refine(isKenyanPhone, "Enter a Kenyan mobile number"),
  email: z.string().trim().email("Enter your own email address").max(255),
});

export const accountSchema = accountContactSchema.extend({
  password: z.string().min(MIN_PASSWORD_LENGTH, "Choose any password with at least 6 characters").max(128),
  confirmPassword: z.string(),
}).refine((data) => data.password === data.confirmPassword, {
  path: ["confirmPassword"], message: "Passwords must match",
});

export const KENYAN_SIGNUP_IDENTITY_KEY = "bnak-kenyan-signup-identity";

export function validateKenyanSignupIdentity(input: { idNumber: string; firstName: string; birthYear: string }, year = new Date().getFullYear()) {
  return z.object({
    idNumber: z.string().trim().regex(/^\d{6,9}$/, "Enter a Kenyan national ID number with 6–9 digits."),
    firstName: z.string().trim().min(1, "Enter your first name as it appears on your ID.").max(100),
    birthYear: z.string().regex(/^\d{4}$/, "Select your year of birth.")
      .refine((value) => Number(value) <= year - 18 && Number(value) >= year - 120, "Select a valid year of birth."),
  }).safeParse(input);
}

export function ownsDocument(userId: string, path: string) {
  const parts = path.split("/");
  return parts.length === 2 && parts[0] === userId && Boolean(parts[1]) && parts[1] !== "." && parts[1] !== "..";
}
