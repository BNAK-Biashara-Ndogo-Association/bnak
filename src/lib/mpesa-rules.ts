import { z } from "zod";
import { normalizePhone } from "@/lib/form-rules";

export const MPESA_ENVIRONMENTS = ["sandbox", "production"] as const;
export const MPESA_CALLBACK_ORIGIN = "https://biasharandogo.com";
export const MPESA_PAYMENT_STATUSES = ["initiating", "pending", "paid", "failed", "cancelled", "timeout"] as const;

export type MpesaEnvironment = (typeof MPESA_ENVIRONMENTS)[number];
export type MpesaPaymentStatus = (typeof MPESA_PAYMENT_STATUSES)[number];
export type MpesaConfig = {
  consumerKey: string;
  consumerSecret: string;
  passkey: string;
  shortcode: string;
  environment: MpesaEnvironment;
};
export type MpesaPaymentSession = { paymentId: string; statusToken: string };

export function createMpesaConfig(value: {
  consumerKey?: string | undefined;
  consumerSecret?: string | undefined;
  passkey?: string | undefined;
  shortcode?: string | undefined;
  environment?: string | undefined;
}): MpesaConfig | null {
  const consumerKey = value.consumerKey?.trim();
  const consumerSecret = value.consumerSecret?.trim();
  const passkey = value.passkey?.trim();
  const shortcode = value.shortcode?.trim();
  const environment = value.environment?.trim() || "sandbox";
  if (!consumerKey || !consumerSecret || !passkey || !shortcode || !/^\d{5,10}$/.test(shortcode)) return null;
  if (!MPESA_ENVIRONMENTS.includes(environment as MpesaEnvironment)) return null;
  return { consumerKey, consumerSecret, passkey, shortcode, environment: environment as MpesaEnvironment };
}

export function mpesaBaseUrl(environment: MpesaEnvironment) {
  return environment === "production" ? "https://api.safaricom.co.ke" : "https://sandbox.safaricom.co.ke";
}

export function mpesaPhone(value: string): string | null {
  const normalized = normalizePhone(value).replace(/^\+/, "");
  const international = normalized.startsWith("0") ? `254${normalized.slice(1)}` : normalized;
  return /^254(?:7|1)\d{8}$/.test(international) ? international : null;
}

export function mpesaTimestamp(date: Date): string {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Africa/Nairobi",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);
  const part = (type: Intl.DateTimeFormatPartTypes) => parts.find((item) => item.type === type)?.value ?? "";
  return `${part("year")}${part("month")}${part("day")}${part("hour")}${part("minute")}${part("second")}`;
}

export function mpesaAccountReference(paymentId: string): string {
  return `BNAK${paymentId.replaceAll("-", "").slice(0, 8).toUpperCase()}`;
}

export function paymentStatusForResultCode(resultCode: number): "paid" | "cancelled" | "timeout" | "failed" {
  if (resultCode === 0) return "paid";
  if (resultCode === 1032) return "cancelled";
  if (resultCode === 1037) return "timeout";
  return "failed";
}

const callbackItem = z.object({
  Name: z.string().max(80),
  Value: z.union([z.string().max(200), z.number()]).nullish(),
});

export const mpesaCallbackSchema = z.object({
  Body: z.object({
    stkCallback: z.object({
      MerchantRequestID: z.string().min(1).max(200),
      CheckoutRequestID: z.string().min(1).max(200),
      ResultCode: z.number().int().min(0).max(100000),
      ResultDesc: z.string().min(1).max(500),
      CallbackMetadata: z.object({ Item: z.array(callbackItem).max(20) }).optional(),
    }),
  }),
}).strict();

export type MpesaCallback = z.infer<typeof mpesaCallbackSchema>;

export function callbackMetadata(callback: MpesaCallback) {
  const items = callback.Body.stkCallback.CallbackMetadata?.Item ?? [];
  const value = (name: string) => items.find((item) => item.Name === name)?.Value;
  return {
    amount: value("Amount"),
    receipt: value("MpesaReceiptNumber"),
    transactionDate: value("TransactionDate"),
    phone: value("PhoneNumber"),
  };
}

export function parseMpesaTransactionDate(value: unknown): string | null {
  const digits = String(value ?? "");
  if (!/^\d{14}$/.test(digits)) return null;
  const iso = `${digits.slice(0, 4)}-${digits.slice(4, 6)}-${digits.slice(6, 8)}T${digits.slice(8, 10)}:${digits.slice(10, 12)}:${digits.slice(12, 14)}+03:00`;
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

export const paymentStatusRequestSchema = z.object({
  paymentId: z.string().uuid(),
  statusToken: z.string().min(40).max(200),
}).strict();
