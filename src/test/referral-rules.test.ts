import { describe, expect, it } from "vitest";
import { looksLikeReferral, nextCommissionStatus, referralCommission } from "@/lib/referral-rules";
import { kaziListingSchema } from "@/lib/kazi-rules";

describe("referral commissions", () => {
  it("pays 20% on membership packages", () => expect(referralCommission("membership", 700)).toBe(140));
  it("pays 15% on Biashara Monday", () => expect(referralCommission("monday", 200)).toBe(30));
  it("pays 15% on paid events", () => expect(referralCommission("event", 1000)).toBe(150));
  it("moves Pending → Verified → Approved → Paid only", () => {
    expect(nextCommissionStatus("pending")).toBe("verified");
    expect(nextCommissionStatus("verified")).toBe("approved");
    expect(nextCommissionStatus("approved")).toBe("paid");
    expect(nextCommissionStatus("paid")).toBeNull();
  });
  it("accepts membership numbers as referral codes", () => {
    expect(looksLikeReferral(" bnak-m000123 ")).toBe(true);
    expect(looksLikeReferral("hello")).toBe(false);
  });
});

describe("KAZI listing commission choice", () => {
  const base = { id: crypto.randomUUID(), partnerApplicationId: crypto.randomUUID(), title: "Honey", kind: "product" as const, description: "Raw honey in jars", price: 500, commissionType: "fixed" as const, imagePath: "a/b/c.jpg", stockQuantity: 5, priceUnit: "per jar", salesVerification: "Receipt check", paymentTerms: "Paid monthly" };
  it("allows No commission with zero value", () => expect(kaziListingSchema.safeParse({ ...base, offersCommission: false, commissionValue: 0 }).success).toBe(true));
  it("requires a commission when offered", () => expect(kaziListingSchema.safeParse({ ...base, offersCommission: true, commissionValue: 0 }).success).toBe(false));
});
