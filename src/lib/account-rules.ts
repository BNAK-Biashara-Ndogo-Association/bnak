import { z } from "zod";
import { isKenyanPhone } from "@/lib/form-rules";

export const MIN_PASSWORD_LENGTH = 6;

export const accountSchema = z.object({
  fullName: z.string().trim().min(2, "Enter your full name").max(100),
  phone: z.string().trim().refine(isKenyanPhone, "Enter a Kenyan mobile number"),
  email: z.string().trim().email("Enter your own email address").max(255),
  password: z.string().min(MIN_PASSWORD_LENGTH, "Choose any password with at least 6 characters").max(128),
  confirmPassword: z.string(),
}).refine((data) => data.password === data.confirmPassword, {
  path: ["confirmPassword"], message: "Passwords must match",
});

export function ownsDocument(userId: string, path: string) {
  const parts = path.split("/");
  return parts.length === 2 && parts[0] === userId && Boolean(parts[1]) && parts[1] !== "." && parts[1] !== "..";
}