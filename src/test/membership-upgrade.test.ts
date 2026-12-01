import { describe, expect, it } from "vitest";
import { JOIN_MEMBERSHIP_TIERS, getMembershipTier } from "@/lib/site-data";
import { COORDINATOR_FEE, upgradeOptions } from "@/lib/membership-upgrade";

describe("membership categories and upgrades", () => {
  it("charges Farmers KSh 500", () => expect(getMembershipTier("farmers")?.amount).toBe(500));
  it("shows all new-member packages including Coordinators", () => expect(JOIN_MEMBERSHIP_TIERS.map((t) => t.id)).toEqual(["genz", "micro", "farmers", "coordinator", "sme", "startup", "growth"]));
  it("charges Gen Z members KSh 250 to upgrade to Micro Business", () => expect(upgradeOptions("genz")[0]).toEqual({ id: "micro", name: "Micro Business", fee: 250 }));
  it("prices Micro upgrades as the difference", () => expect(upgradeOptions("micro")).toEqual([{ id: "farmers", name: "Farmers", fee: 150 }, { id: "sme", name: "SME", fee: 350 }, { id: "startup", name: "Startup SME", fee: 650 }, { id: "growth", name: "Growth SME", fee: 650 }]));
  it("prices Farmers upgrades as the difference", () => expect(upgradeOptions("farmers")).toEqual([{ id: "sme", name: "SME", fee: 200 }, { id: "startup", name: "Startup SME", fee: 500 }, { id: "growth", name: "Growth SME", fee: 500 }]));
  it("only offers KSh 1000 categories above SME", () => expect(upgradeOptions("sme")).toEqual([{ id: "startup", name: "Startup SME", fee: 300 }, { id: "growth", name: "Growth SME", fee: 300 }]));
  it("never offers a downgrade or equal-price upgrade from Startup or Growth", () => {
    expect(upgradeOptions("startup")).toEqual([]);
    expect(upgradeOptions("growth")).toEqual([]);
  });
  it("charges KSh 500 for Coordinator status", () => expect(COORDINATOR_FEE).toBe(500));
});
