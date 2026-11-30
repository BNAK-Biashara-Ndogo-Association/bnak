import { describe, expect, it } from "vitest";

import { BUY_BNAK_COPY, POSTER_FORMATS, buyBnakFileName, buyBnakProfilePath, buyBnakProfileUrl, buyBnakShareText, campaignBusinessName, canGenerateBuyBnak, normalizeBuyBnakMemberNumber } from "@/lib/buy-bnak-rules";

describe("BUY BNAK member rules", () => {
  it("allows every saved registration with a member number, regardless of review status", () => {
    expect(canGenerateBuyBnak({ businessName: "Mama Mboga", memberNumber: "BNAK-M000123" })).toBe(true);
  });

  it("requires a valid permanent BNAK-M number", () => {
    expect(canGenerateBuyBnak({ businessName: "Mama Mboga", memberNumber: "500123" })).toBe(false);
    expect(normalizeBuyBnakMemberNumber(" bnak-m000123 ")).toBe("BNAK-M000123");
  });

  it("uses the registered business name before a trading name or personal name", () => {
    expect(campaignBusinessName({ registered_business_name: "Jamii Enterprises Ltd", business_name: "Jamii Shop", full_name: "Amina Noor", bnak_member_number: "BNAK-M000123" })).toBe("Jamii Enterprises Ltd");
    expect(campaignBusinessName({ registered_business_name: null, business_name: "Jamii Shop", full_name: "Amina Noor", bnak_member_number: "BNAK-M000123" })).toBe("Jamii Shop");
    expect(campaignBusinessName({ registered_business_name: null, business_name: "", full_name: "Amina Noor", bnak_member_number: "BNAK-M000123" })).toBe("Amina Noor");
  });

  it("creates an individual profile QR link without a directory route", () => {
    expect(buyBnakProfilePath("bnak-m000123")).toBe("/buy-bnak/BNAK-M000123");
    expect(buyBnakProfileUrl("https://kenya-msme-growth-hub.lovable.app", "BNAK-M000123")).toBe("https://kenya-msme-growth-hub.lovable.app/buy-bnak/BNAK-M000123");
  });

  it("uses the requested campaign wording and member details in social sharing", () => {
    const text = buyBnakShareText({ businessName: "Jamii Shop", memberNumber: "BNAK-M000123" }, "https://example.com/buy-bnak/BNAK-M000123");
    expect(text).toContain("BUY BNAK – SUPPORT LOCAL, GROW KENYA");
    expect(text).toContain("Jamii Shop · BNAK-M000123");
    expect(text).toContain(BUY_BNAK_COPY.message);
  });

  it("prepares A4 and 148 mm square sticker PDF dimensions", () => {
    expect(POSTER_FORMATS.a4.pdfWidth).toBeCloseTo(595.28);
    expect(POSTER_FORMATS.a4.pdfHeight).toBeCloseTo(841.89);
    expect(POSTER_FORMATS.sticker.pdfWidth).toBeCloseTo(419.53);
    expect(POSTER_FORMATS.sticker.pdfHeight).toBeCloseTo(419.53);
  });

  it("names downloads with the member number and selected format", () => {
    expect(buyBnakFileName("BNAK-M000123", "a4", "pdf")).toBe("bnak-m000123-buy-bnak-a4.pdf");
    expect(buyBnakFileName("BNAK-M000123", "share", "png")).toBe("bnak-m000123-buy-bnak-share.png");
  });
});
