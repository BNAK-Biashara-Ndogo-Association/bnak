import { describe, expect, it } from "vitest";
import { accountSchema, ownsDocument } from "@/lib/account-rules";

const valid = { fullName: "Jane Wanjiku", phone: "0711422163", email: "jane@example.com", password: "LongPass123", confirmPassword: "LongPass123" };

describe("Separate account rules", () => {
  it("requires each person's own name", () => { expect(accountSchema.safeParse({ ...valid, fullName: "" }).success).toBe(false); });
  it("requires a phone number", () => { expect(accountSchema.safeParse({ ...valid, phone: "" }).success).toBe(false); });
  it("allows signup without an email address and validates one if entered", () => {
    expect(accountSchema.safeParse({ ...valid, email: "" }).success).toBe(true);
    expect(accountSchema.safeParse({ ...valid, email: "invalid" }).success).toBe(false);
  });
  it("requires matching confirmation passwords", () => { expect(accountSchema.safeParse({ ...valid, confirmPassword: "different" }).success).toBe(false); });
  it("allows any password with at least 6 characters", () => {
    expect(accountSchema.safeParse({ ...valid, password: "simple", confirmPassword: "simple" }).success).toBe(true);
    expect(accountSchema.safeParse({ ...valid, password: "12345", confirmPassword: "12345" }).success).toBe(false);
  });
  it("allows separate accounts with no device registration limit", () => {
    expect(accountSchema.safeParse(valid).success).toBe(true);
    expect(accountSchema.safeParse({ ...valid, fullName: "John Otieno", phone: "0712345678", email: "john@example.com" }).success).toBe(true);
  });
  it("accepts only the signed-in account's ID document folder", () => {
    expect(ownsDocument("owner-a", "owner-a/front.jpg")).toBe(true);
    expect(ownsDocument("owner-a", "owner-b/front.jpg")).toBe(false);
    expect(ownsDocument("owner-a", "front.jpg")).toBe(false);
    expect(ownsDocument("owner-a", "owner-a/../front.jpg")).toBe(false);
  });
});
