import { describe, expect, it } from "vitest";
import { membershipBenefitsUnlocked, membershipCanPay, membershipStatus } from "@/lib/membership-status";

const now = new Date("2026-11-25T00:00:00Z");
const at = (days: number) => new Date(now.getTime() + days * 86_400_000).toISOString();

describe("annual membership status", () => {
  it("unpaid applications are pending", () => expect(membershipStatus({ payment_status: "unpaid", membership_expires_at: null }, false, now)).toBe("PENDING"));
  it("more than 30 days left is active", () => expect(membershipStatus({ payment_status: "recorded", membership_expires_at: at(200) }, false, now)).toBe("ACTIVE"));
  it("within 30 days is expiring soon", () => expect(membershipStatus({ payment_status: "recorded", membership_expires_at: at(10) }, false, now)).toBe("EXPIRING_SOON"));
  it("past expiry is expired", () => expect(membershipStatus({ payment_status: "recorded", membership_expires_at: at(-1) }, false, now)).toBe("EXPIRED"));
  it("expired with a renewal payment in progress is pending renewal", () => expect(membershipStatus({ payment_status: "recorded", membership_expires_at: at(-1) }, true, now)).toBe("PENDING_RENEWAL"));
  it("benefits lock after expiry", () => {
    expect(membershipBenefitsUnlocked({ payment_status: "recorded", membership_expires_at: at(1) }, now)).toBe(true);
    expect(membershipBenefitsUnlocked({ payment_status: "recorded", membership_expires_at: at(-1) }, now)).toBe(false);
  });
  it("renewal opens only within 30 days or after expiry", () => {
    expect(membershipCanPay({ payment_status: "recorded", membership_expires_at: at(100) }, now)).toBe(false);
    expect(membershipCanPay({ payment_status: "recorded", membership_expires_at: at(20) }, now)).toBe(true);
    expect(membershipCanPay({ payment_status: "recorded", membership_expires_at: at(-50) }, now)).toBe(true);
  });
});
