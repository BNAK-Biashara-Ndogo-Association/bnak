import { describe, expect, it, vi } from "vitest";
import {
  createMpesaConfig,
  MPESA_CALLBACK_ORIGIN,
  mpesaAccountReference,
  mpesaCallbackSchema,
  callbackMetadata,
  mpesaPhone,
  mpesaTimestamp,
  parseMpesaTransactionDate,
  paymentStatusForResultCode,
} from "@/lib/mpesa-rules";
import { createPaymentToken, hashPaymentToken, paymentTokensEqual, queryStkResultCode } from "@/lib/mpesa.server";
import { membershipDiscount } from "@/lib/membership-discount";
import { getMembershipTier } from "@/lib/site-data";

describe("Daraja payment rules", () => {
  it("reduces the first Micro Business payment to KSh 200 with the Githurai code", () => {
    const tier = getMembershipTier("micro")!;
    expect(membershipDiscount(" bnak-githurai ", tier.id, false)).toBe(150);
    expect(tier.amount - (membershipDiscount("BNAK-GITHURAI", tier.id, false) ?? 0)).toBe(200);
    expect(membershipDiscount("", tier.id, false)).toBe(0);
    expect(membershipDiscount("wrong-code", tier.id, false)).toBeNull();
    expect(membershipDiscount("BNAK-GITHURAI", tier.id, true)).toBeNull();
    expect(membershipDiscount("BNAK-GITHURAI", "growth", false)).toBeNull();
  });
  it("uses a queried cancellation only for the matching checkout", async () => {
    const config = { environment: "sandbox" as const, shortcode: "174379", passkey: "test", consumerKey: "test", consumerSecret: "test" };
    const fetchMock = vi.spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(Response.json({ access_token: "test" }))
      .mockResolvedValueOnce(Response.json({ CheckoutRequestID: "current", ResultCode: 1032 }))
      .mockResolvedValueOnce(Response.json({ access_token: "test" }))
      .mockResolvedValueOnce(Response.json({ CheckoutRequestID: "different", ResultCode: 1032 }));
    try {
      await expect(queryStkResultCode(config, "current")).resolves.toBe("1032");
      await expect(queryStkResultCode(config, "current")).resolves.toBeNull();
    } finally {
      fetchMock.mockRestore();
    }
  });
  it("uses high-entropy private tokens and compares only their hashes", async () => {
    const callbackToken = createPaymentToken();
    const otherToken = createPaymentToken();
    expect(callbackToken).not.toBe(otherToken);
    expect(callbackToken.length).toBeGreaterThanOrEqual(40);
    const hash = await hashPaymentToken(callbackToken);
    expect(paymentTokensEqual(hash, await hashPaymentToken(callbackToken))).toBe(true);
    expect(paymentTokensEqual(hash, await hashPaymentToken(otherToken))).toBe(false);
  });

  it("converts supported Kenyan phone formats to Daraja format", () => {
    expect(mpesaPhone("0711 422 163")).toBe("254711422163");
    expect(mpesaPhone("+254711422163")).toBe("254711422163");
    expect(mpesaPhone("0111422163")).toBe("254111422163");
    expect(mpesaPhone("1234")).toBeNull();
  });

  it("creates the Daraja timestamp in Nairobi time", () => {
    expect(mpesaTimestamp(new Date("2026-11-24T19:58:07.000Z"))).toBe("20261124225807");
  });

  it("uses a stable twelve-character Paybill account reference", () => {
    expect(mpesaAccountReference("123e4567-e89b-42d3-a456-426614174000")).toBe("BNAK123E4567");
  });

  it("uses the stable public production website for Daraja callbacks", () => {
    const callback = new URL("/api/public/mpesa/callback", MPESA_CALLBACK_ORIGIN);
    expect(callback.toString()).toBe("https://biasharandogo.com/api/public/mpesa/callback");
    expect(callback.protocol).toBe("https:");
  });

  it("requires every Daraja credential and a valid shortcode", () => {
    expect(createMpesaConfig({ consumerKey: "key", consumerSecret: "secret", passkey: "pass", shortcode: "174379", environment: "sandbox" })).not.toBeNull();
    expect(createMpesaConfig({ consumerKey: "key", consumerSecret: "secret", passkey: "pass", shortcode: "174379", environment: "other" })).toBeNull();
    expect(createMpesaConfig({ consumerKey: "key", consumerSecret: "secret", passkey: "pass", shortcode: "", environment: "sandbox" })).toBeNull();
  });

  it("parses successful callback metadata without trusting missing fields", () => {
    const parsed = mpesaCallbackSchema.parse({
      Body: { stkCallback: {
        MerchantRequestID: "merchant-1", CheckoutRequestID: "checkout-1", ResultCode: 0, ResultDesc: "Success",
        CallbackMetadata: { Item: [
          { Name: "Amount", Value: 200 }, { Name: "MpesaReceiptNumber", Value: "TKL123ABC" },
          { Name: "TransactionDate", Value: 20261124225807 }, { Name: "PhoneNumber", Value: 254711422163 },
        ] },
      } },
    });
    expect(callbackMetadata(parsed)).toEqual({ amount: 200, receipt: "TKL123ABC", transactionDate: 20261124225807, phone: 254711422163 });
  });

  it("accepts cancelled callbacks without fabricated payment metadata", () => {
    const parsed = mpesaCallbackSchema.safeParse({ Body: { stkCallback: { MerchantRequestID: "m", CheckoutRequestID: "c", ResultCode: 1032, ResultDesc: "Cancelled" } } });
    expect(parsed.success).toBe(true);
  });

  it("maps only result code zero to paid", () => {
    expect(paymentStatusForResultCode(0)).toBe("paid");
    expect(paymentStatusForResultCode(1032)).toBe("cancelled");
    expect(paymentStatusForResultCode(1037)).toBe("timeout");
    expect(paymentStatusForResultCode(2001)).toBe("failed");
  });

  it("converts Daraja transaction dates from Nairobi time to ISO", () => {
    expect(parseMpesaTransactionDate(20261124225807)).toBe("2026-11-24T19:58:07.000Z");
    expect(parseMpesaTransactionDate("not-a-date")).toBeNull();
  });
});
