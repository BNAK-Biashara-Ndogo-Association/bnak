import { PARTNERSHIP_FEES } from "@/lib/site-data";
import { describe, expect, it } from "vitest";
import { MEMBERSHIP_TIERS, JOIN_MEMBERSHIP_TIERS, COORDINATOR_TIER, getMembershipTier } from "@/lib/site-data";
import { businessRegistrationSchema } from "@/lib/form-rules";

describe("Requested membership rules", () => {
  it("lists the BNAK GEN Z annual package and requires no registration certificate", () => {
    expect(getMembershipTier("genz")).toMatchObject({ name: "BNAK GEN Z", amount: 250, price: "KSh 250 / Year", note: "Age 18–22", perks: ["Membership", "Business & Digital Skills", "Mentorship & Opportunities", "BNAK Events & Network"] });
    expect(businessRegistrationSchema.safeParse({ turnoverRange: "Below KSh 50,000", membershipType: "genz" }).success).toBe(true);
  });
  it("charges Micro Business KSh 350", () => { expect(MEMBERSHIP_TIERS.find((t) => t.id === "micro")?.amount).toBe(350); });
  it("charges SME KSh 700", () => { expect(MEMBERSHIP_TIERS.find((t) => t.id === "sme")?.amount).toBe(700); });
  it("offers Startup Plus at KSh 10,000 per year", () => {
    expect(getMembershipTier("startup")).toMatchObject({
      name: "Startup Plus",
      amount: 10000,
      price: "KSh 10,000/year",
      perks: ["Product Pilot", "Launch Support", "Market Testing", "Promotion", "Growth Support"],
    });
  });
  it("charges Growth SME KSh 1000", () => { expect(getMembershipTier("growth")?.amount).toBe(1000); });
  it("charges Enterprise SME KSh 5000", () => { expect(MEMBERSHIP_TIERS.find((t) => t.id === "enterprise")?.amount).toBe(5000); });
  it("retains Grassroots Coordinator", () => { expect(COORDINATOR_TIER.id).toBe("coordinator"); expect(COORDINATOR_TIER.amount).toBe(500); });
  it("offers the updated categories to new sign-ups", () => {
    expect(JOIN_MEMBERSHIP_TIERS.map((t) => t.id)).toEqual(["genz", "micro", "farmers", "coordinator", "sme", "growth", "startup"]);
    expect(JOIN_MEMBERSHIP_TIERS.map((t) => t.amount)).toEqual([250, 350, 500, 500, 700, 1000, 10000]);
  });
  it("keeps Enterprise SME hidden from new sign-ups", () => {
    const ids: string[] = JOIN_MEMBERSHIP_TIERS.map((t) => t.id);
    expect(ids).toContain("growth");
    expect(ids).not.toContain("enterprise");
  });
  it("keeps Growth and Enterprise SME for existing members", () => {
    expect(getMembershipTier("growth")).toMatchObject({ id: "growth", amount: 1000 });
    expect(getMembershipTier("enterprise")).toMatchObject({ id: "enterprise", amount: 5000 });
  });
  it("charges KSh 500 for the Coordinators Package", () => {
    expect(getMembershipTier("coordinator")).toMatchObject({ id: "coordinator", amount: 500, price: "KSh 500" });
  });
  it("carries Micro Business and KSh 350 from its card", () => { expect(getMembershipTier("micro")).toMatchObject({ id: "micro", name: "Micro Business", amount: 350, price: "KSh 350" }); });
  it("carries SME and KSh 700 from its card", () => { expect(getMembershipTier("sme")).toMatchObject({ id: "sme", name: "SME", amount: 700, price: "KSh 700" }); });
  it("carries Enterprise SME and KSh 5,000 from its card", () => { expect(getMembershipTier("enterprise")).toMatchObject({ id: "enterprise", name: "Enterprise SME", amount: 5000, price: "KSh 5,000" }); });
  it("Micro needs no certificate", () => { expect(businessRegistrationSchema.safeParse({ turnoverRange: "Below KSh 50,000", membershipType: "micro" }).success).toBe(true); });
  it("SME certificate is optional", () => { expect(businessRegistrationSchema.safeParse({ turnoverRange: "Below KSh 50,000", membershipType: "sme" }).success).toBe(true); });
  it("accepts Startup Plus without a certificate", () => { expect(businessRegistrationSchema.safeParse({ turnoverRange: "Below KSh 50,000", membershipType: "startup" }).success).toBe(true); });
  it.each(["micro", "farmers", "sme", "startup", "growth", "enterprise", "coordinator"])("allows %s without registered business details", (membershipType) => {
    expect(businessRegistrationSchema.safeParse({
      turnoverRange: "Below KSh 50,000", membershipType, farmingType: "Dairy",
      coordinatorArea: "Gikomba market", coordinatorRole: "Business activation agent",
    }).success).toBe(true);
  });
});
describe("partnership fees and no uploads", () => {
  it("displays the updated County and National Partner prices", () => {
    expect(PARTNERSHIP_FEES.map((f) => f.price)).toEqual(["KSh 150,000", "KSh 200,000"]);
  });
  it("Growth SME needs a registration number, not a certificate upload", () => { expect(businessRegistrationSchema.safeParse({ turnoverRange: "Below KSh 50,000", membershipType: "growth", registeredBusinessName: "Duka Ltd", registrationNumber: "BN-123" }).success).toBe(true); });
});
