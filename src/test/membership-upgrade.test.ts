import { describe, expect, it } from "vitest";
import { JOIN_MEMBERSHIP_TIERS, getMembershipTier } from "@/lib/site-data";
import { COORDINATOR_FEE, upgradeOptions } from "@/lib/membership-upgrade";
import { membershipApplicationPaymentAction, membershipSubmissionAction, primaryMembershipApplication } from "@/lib/membership-application-rules";

describe("membership categories and upgrades", () => {
  it("charges Farmers KSh 500", () => expect(getMembershipTier("farmers")?.amount).toBe(500));
  it("shows all new-member packages including Coordinators", () => expect(JOIN_MEMBERSHIP_TIERS.map((t) => t.id)).toEqual(["genz", "micro", "farmers", "coordinator", "sme", "growth", "startup"]));
  it("charges Gen Z members KSh 100 to upgrade to Micro Business", () => expect(upgradeOptions("genz")[0]).toEqual({ id: "micro", name: "Micro Business", fee: 100 }));
  it("prices Micro upgrades as the difference", () => expect(upgradeOptions("micro")).toEqual([{ id: "farmers", name: "Farmers", fee: 150 }, { id: "sme", name: "SME", fee: 350 }, { id: "growth", name: "Growth SME", fee: 650 }, { id: "startup", name: "Startup Plus", fee: 9650 }]));
  it("prices Farmers upgrades as the difference", () => expect(upgradeOptions("farmers")).toEqual([{ id: "sme", name: "SME", fee: 200 }, { id: "growth", name: "Growth SME", fee: 500 }, { id: "startup", name: "Startup Plus", fee: 9500 }]));
  it("prices SME upgrades as the difference", () => expect(upgradeOptions("sme")).toEqual([{ id: "growth", name: "Growth SME", fee: 300 }, { id: "startup", name: "Startup Plus", fee: 9300 }]));
  it("offers Startup Plus to Growth and Enterprise members without offering downgrades", () => {
    expect(upgradeOptions("growth")).toEqual([{ id: "startup", name: "Startup Plus", fee: 9000 }]);
    expect(upgradeOptions("enterprise")).toEqual([{ id: "startup", name: "Startup Plus", fee: 5000 }]);
    expect(upgradeOptions("startup")).toEqual([]);
  });
  it("allows retrying the same application but blocks another package submission", () => {
    const applicationId = "8b4dd38b-2d53-4de4-bf4c-67c83916e071";
    expect(membershipSubmissionAction(applicationId, applicationId)).toBe("retry");
    expect(membershipSubmissionAction(applicationId, "f0d1d1b3-167f-4be4-a01b-b92fa5532b74")).toBe("already-exists");
    expect(membershipSubmissionAction(null, applicationId)).toBe("create");
  });
  it("blocks payment for an extra tier when a paid membership already exists", () => {
    const paidGenZ = { id: "paid-genz", payment_status: "recorded", membership_expires_at: "2027-12-01T00:00:00.000Z" };
    const pendingMicro = { id: "pending-micro", payment_status: "pending", membership_expires_at: null };
    expect(primaryMembershipApplication([pendingMicro, paidGenZ])).toEqual(paidGenZ);
    expect(membershipApplicationPaymentAction(paidGenZ, paidGenZ.id, new Date("2026-12-01T00:00:00.000Z"))).toBe("unavailable");
    expect(membershipApplicationPaymentAction(pendingMicro, paidGenZ.id)).toBe("additional");
  });
  it("keeps payment available for the one primary unpaid application", () => {
    const pendingGenZ = { id: "pending-genz", payment_status: "pending", membership_expires_at: null };
    expect(membershipApplicationPaymentAction(pendingGenZ, pendingGenZ.id)).toBe("pay");
  });
  it("charges KSh 500 for Coordinator status", () => expect(COORDINATOR_FEE).toBe(500));
});
