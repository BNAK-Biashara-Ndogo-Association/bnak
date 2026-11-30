import { describe, expect, it } from "vitest";
import { kaziContactHref, kaziCanAddListing, filterKaziListings, kaziListingKindFields, kaziListingSchema, kaziCommissionAmount, kaziMonthlyFee, kaziReferralUrl, kaziSubscriptionStatus, kaziTargetAllowed } from "@/lib/kazi-rules";

describe("BNAK KAZI rules", () => {
  it("charges County KSh 1,000 and National KSh 2,000 monthly", () => {
    expect(kaziMonthlyFee("county")).toBe(1000);
    expect(kaziMonthlyFee("national")).toBe(2000);
  });

  it("limits each partner to five listings", () => {
    expect(kaziCanAddListing(4)).toBe(true);
    expect(kaziCanAddListing(5)).toBe(false);
  });

  it("starts at approved partner coverage and upgrades County only upward", () => {
    expect(kaziTargetAllowed({ partnerTier: "county", targetTier: "county" })).toBe(true);
    expect(kaziTargetAllowed({ partnerTier: "county", targetTier: "national" })).toBe(false);
    expect(kaziTargetAllowed({ partnerTier: "county", currentTier: "county", targetTier: "national" })).toBe(true);
    expect(kaziTargetAllowed({ partnerTier: "national", currentTier: "national", targetTier: "county" })).toBe(false);
  });

  it("calculates percentage and fixed commissions from verified sale amounts", () => {
    expect(kaziCommissionAmount(10000, "percentage", 7.5)).toBe(750);
    expect(kaziCommissionAmount(10000, "fixed", 250)).toBe(250);
  });

  it("marks an active monthly period expired after its end date", () => {
    const now = new Date("2026-12-01T00:00:00Z");
    expect(kaziSubscriptionStatus({ status: "active", current_period_end: "2026-12-02T00:00:00Z" }, now)).toBe("ACTIVE");
    expect(kaziSubscriptionStatus({ status: "active", current_period_end: "2026-11-30T00:00:00Z" }, now)).toBe("EXPIRED");
  });

  it("builds a unique-code KAZI referral link", () => {
    expect(kaziReferralUrl("https://biasharandogo.com", "KAZI-ABC123XYZ9")).toBe("https://biasharandogo.com/kazi?ref=KAZI-ABC123XYZ9");
  });
});

describe("KAZI goods and services fields", () => {
  const base = { id: crypto.randomUUID(), partnerApplicationId: crypto.randomUUID(), title: "Item", description: "A long enough description", price: 100, commissionType: "fixed" as const, commissionValue: 10, imagePath: "u/i/x.jpg", salesVerification: "Receipt check", paymentTerms: "M-Pesa within 7 days" };
  it("goods require stock quantity and selling unit", () => {
    expect(kaziListingSchema.safeParse({ ...base, kind: "product" }).success).toBe(false);
    expect(kaziListingSchema.safeParse({ ...base, kind: "product", stockQuantity: 5, priceUnit: "per kg" }).success).toBe(true);
  });
  it("services require availability and service details", () => {
    expect(kaziListingSchema.safeParse({ ...base, kind: "service", stockQuantity: 5, priceUnit: "per kg" }).success).toBe(false);
    expect(kaziListingSchema.safeParse({ ...base, kind: "service", availability: "Mon–Fri", serviceDetails: "2 hours" }).success).toBe(true);
  });
  it("stores only the fields of the chosen category", () => {
    expect(kaziListingKindFields({ kind: "service", stockQuantity: 5, priceUnit: "x", availability: "Daily", serviceDetails: "1h" })).toEqual({ stock_quantity: null, price_unit: null, availability: "Daily", service_details: "1h" });
  });
});

describe("KAZI marketplace filters", () => {
  const rows = [
    { kind: "product", title: "Honey", description: "jar", partner_name: "A", price: 650, county: null, stock_quantity: 0, availability: null },
    { kind: "product", title: "Jiko", description: "stove", partner_name: "B", price: 2200, county: "Nairobi", stock_quantity: 5, availability: null },
    { kind: "service", title: "Delivery", description: "boda", partner_name: "C", price: 250, county: "Nairobi", stock_quantity: null, availability: "Mon–Sat" },
  ];
  const f = { kind: "product", search: "", maxPrice: null, location: "", inStockOnly: false, availability: "" };
  it("filters by category, search, price, location, stock and availability", () => {
    expect(filterKaziListings(rows, f).map((r) => r.title)).toEqual(["Honey", "Jiko"]);
    expect(filterKaziListings(rows, { ...f, search: "stove" }).map((r) => r.title)).toEqual(["Jiko"]);
    expect(filterKaziListings(rows, { ...f, maxPrice: 1000 }).map((r) => r.title)).toEqual(["Honey"]);
    expect(filterKaziListings(rows, { ...f, location: "Nairobi" }).map((r) => r.title)).toEqual(["Jiko"]);
    expect(filterKaziListings(rows, { ...f, location: "nairobi " }).map((r) => r.title)).toEqual(["Jiko"]);
    expect(filterKaziListings(rows, { ...f, search: "nairobi" }).map((r) => r.title)).toEqual(["Jiko"]);
    expect(filterKaziListings(rows, { ...f, inStockOnly: true }).map((r) => r.title)).toEqual(["Jiko"]);
    expect(filterKaziListings(rows, { ...f, kind: "service", availability: "sat" }).map((r) => r.title)).toEqual(["Delivery"]);
  });
});

describe("KAZI listing terms and contacts", () => {
  const base = { id: crypto.randomUUID(), partnerApplicationId: crypto.randomUUID(), title: "Item", kind: "product" as const, description: "A long enough description", price: 100, commissionType: "fixed" as const, commissionValue: 10, imagePath: "u/i/x.jpg", stockQuantity: 5, priceUnit: "per kg", salesVerification: "Receipt check", paymentTerms: "M-Pesa within 7 days" };
  it("every listing must state sales verification and commission payment terms", () => {
    expect(kaziListingSchema.safeParse({ ...base, salesVerification: "" }).success).toBe(false);
    expect(kaziListingSchema.safeParse({ ...base, paymentTerms: "" }).success).toBe(false);
    expect(kaziListingSchema.safeParse(base).success).toBe(true);
  });
  it("extra contact options need a valid phone or email", () => {
    expect(kaziListingSchema.safeParse({ ...base, contactChannels: [{ type: "whatsapp", value: "0711422163" }, { type: "email", value: "sales@shop.co.ke" }] }).success).toBe(true);
    expect(kaziListingSchema.safeParse({ ...base, contactChannels: [{ type: "sms", value: "abc" }] }).success).toBe(false);
  });
  it("builds links for each contact option", () => {
    expect(kaziContactHref({ type: "whatsapp", value: "0711422163" })).toBe("https://wa.me/254711422163");
    expect(kaziContactHref({ type: "sms", value: "0711422163" })).toBe("sms:+254711422163");
  });
});
