import { describe, it, expect } from "vitest";
import { stepAboutSchema } from "./form-rules";
const base = { fullName: "Jane Doe", phone: "0712345678", email: "jane@example.com", idNumber: "12345678", gender: "Male", ageGroup: "36–45" };
describe("register only from your own country", () => {
  it("blocks Ugandans from the Kenya registration", () => {
    expect(stepAboutSchema.safeParse({ ...base, country: "Uganda", idType: "Passport" }).success).toBe(false);
  });
  it("blocks every non-Kenyan country from Kenya KYC even with a passport", () => {
    expect(stepAboutSchema.safeParse({ ...base, country: "Ethiopia", idType: "Passport" }).success).toBe(false);
  });
  it("blocks a Kenyan National ID for a non-Kenyan", () => {
    expect(stepAboutSchema.safeParse({ ...base, country: "Ethiopia", idType: "National ID" }).success).toBe(false);
  });
  it("allows a Kenyan with a National ID", () => {
    expect(stepAboutSchema.safeParse({ ...base, country: "Kenya", idType: "National ID" }).success).toBe(true);
  });
});
