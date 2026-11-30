import { describe, it, expect } from "vitest";
import { businessRegistrationSchema } from "@/lib/form-rules";
describe("monthly turnover range", () => {
  it("is required", () => expect(businessRegistrationSchema.safeParse({ membershipType: "micro" }).success).toBe(false));
  it("accepts one of the six ranges", () => expect(businessRegistrationSchema.safeParse({ membershipType: "micro", turnoverRange: "Above KSh 1,000,000" }).success).toBe(true));
  it("rejects other values", () => expect(businessRegistrationSchema.safeParse({ membershipType: "micro", turnoverRange: "KSh 2M" }).success).toBe(false));
});
