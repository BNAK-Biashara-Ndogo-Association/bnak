import { describe, it, expect } from "vitest";
import { businessRegistrationSchema } from "@/lib/form-rules";
describe("farming type", () => {
  it("is required for Farmers", () => { expect(businessRegistrationSchema.safeParse({ membershipType: "farmers" }).success).toBe(false); expect(businessRegistrationSchema.safeParse({ membershipType: "farmers", farmingType: "Dairy", turnoverRange: "Below KSh 50,000" }).success).toBe(true); });
  it("is not required for Micro", () => { expect(businessRegistrationSchema.safeParse({ turnoverRange: "Below KSh 50,000", membershipType: "micro" }).success).toBe(true); });
});
