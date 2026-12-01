import { describe, expect, it } from "vitest";

import {
  adminOverviewCounts,
  eventConfirmationAllowed,
  eventFeeSettingsSchema,
  loanReviewSchema,
  membershipIsActive,
  membershipPaymentSchema,
  membershipReviewSchema,
  normalizeEventFees,
  partnershipReviewSchema,
} from "@/lib/operations-rules";

const id = "00000000-0000-0000-0000-000000000001";

describe("Internal operations rules", () => {
  it("requires a real reference and does not accept a browser-supplied payment amount", () => {
    const input = { id, paymentMethod: "mpesa", paymentReference: "QK123ABC", payment_amount: 1 };
    const parsed = membershipPaymentSchema.safeParse(input);
    expect(parsed.success).toBe(false);
    expect(membershipPaymentSchema.parse({ id, paymentMethod: "mpesa", paymentReference: "QK123ABC" })).toEqual({ id, paymentMethod: "mpesa", paymentReference: "QK123ABC" });
  });

  it("activates membership only after both KYC verification and a recorded payment", () => {
    expect(membershipIsActive({ status: "verified", payment_status: "pending" })).toBe(false);
    expect(membershipIsActive({ status: "new", payment_status: "recorded" })).toBe(false);
    expect(membershipIsActive({ status: "verified", payment_status: "recorded" })).toBe(true);
  });

  it("summarizes active members and work awaiting administration", () => {
    expect(adminOverviewCounts({
      memberships: [
        { status: "verified", payment_status: "recorded" },
        { status: "under_review", payment_status: "pending" },
        { status: "rejected", payment_status: "pending" },
      ],
      eacApplications: [{}],
      loans: [{ status: "new" }, { status: "sent_to_lender" }],
      partnerApplications: [{ partnership_status: "pending" }, { partnership_status: "approved" }],
      eventRegistrations: [{}, {}],
      contactMessages: [{ status: "new" }, { status: "resolved" }],
    })).toEqual({
      memberships: 3,
      activeMemberships: 1,
      membershipReviews: 1,
      membershipPayments: 1,
      eacApplications: 1,
      loanReviews: 1,
      partnerReviews: 1,
      eventRegistrations: 2,
      openMessages: 1,
    });
  });

  it("requires useful notes when requesting membership or loan information", () => {
    expect(membershipReviewSchema.safeParse({ id, status: "info_requested", adminNotes: "short" }).success).toBe(false);
    expect(loanReviewSchema.safeParse({ id, status: "info_requested", adminNotes: "Please upload a clearer ID photo." }).success).toBe(true);
  });

  it("keeps BNAK loan review separate from lender approval", () => {
    expect(loanReviewSchema.safeParse({ id, status: "approved", adminNotes: "" }).success).toBe(false);
    expect(loanReviewSchema.safeParse({ id, status: "sent_to_lender", adminNotes: "" }).success).toBe(true);
  });

  it("requires a verified payment before confirming a paid event registration", () => {
    expect(eventConfirmationAllowed(500, "confirmed", 0)).toBe(false);
    expect(eventConfirmationAllowed(500, "confirmed", 1)).toBe(true);
    expect(eventConfirmationAllowed(0, "confirmed", 0)).toBe(true);
    expect(eventConfirmationAllowed(500, "cancelled", 0)).toBe(true);
  });

  it("allows only defined partnership lifecycle states and a nullable expiry", () => {
    expect(partnershipReviewSchema.safeParse({ id, status: "approved", expiresAt: "", adminNotes: "KYC checked" }).success).toBe(true);
    expect(partnershipReviewSchema.safeParse({ id, status: "paid", expiresAt: "", adminNotes: "" }).success).toBe(false);
    expect(partnershipReviewSchema.safeParse({ id, status: "inactive", expiresAt: "tomorrow", adminNotes: "" }).success).toBe(false);
  });

  it("normalises every category to zero for an explicitly free event", () => {
    const parsed = eventFeeSettingsSchema.parse({ eventKey: "2026-12-03", isFree: true, individualFee: 200, corporateFee: 500, groupFee: 900 });
    expect(normalizeEventFees(parsed)).toEqual({ event_key: "2026-12-03", is_free: true, individual_fee: 0, corporate_fee: 0, group_fee: 0 });
  });

  it("allows unpublished fees but rejects a misleading zero paid category", () => {
    expect(eventFeeSettingsSchema.safeParse({ eventKey: "2026-12-03", isFree: false, individualFee: null, corporateFee: null, groupFee: null }).success).toBe(true);
    expect(eventFeeSettingsSchema.safeParse({ eventKey: "2026-12-03", isFree: false, individualFee: 0, corporateFee: null, groupFee: null }).success).toBe(false);
  });
});
