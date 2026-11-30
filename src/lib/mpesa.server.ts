import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import type { Database } from "@/integrations/supabase/types";
import {
  mpesaAccountReference,
  mpesaBaseUrl,
  mpesaPhone,
  mpesaTimestamp,
  type MpesaConfig,
  type MpesaPaymentSession,
} from "@/lib/mpesa-rules";

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/g, "");
}

export function createPaymentToken(): string {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  return bytesToBase64Url(bytes);
}

export async function hashPaymentToken(token: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token));
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

export function paymentTokensEqual(left: string, right: string): boolean {
  if (left.length !== right.length) return false;
  let difference = 0;
  for (let index = 0; index < left.length; index += 1) difference |= left.charCodeAt(index) ^ right.charCodeAt(index);
  return difference === 0;
}

function password(config: MpesaConfig, timestamp: string): string {
  return btoa(`${config.shortcode}${config.passkey}${timestamp}`);
}

const oauthSchema = z.object({ access_token: z.string().min(1) });
const stkResponseSchema = z.object({
  MerchantRequestID: z.string().optional(),
  CheckoutRequestID: z.string().optional(),
  ResponseCode: z.union([z.string(), z.number()]).optional(),
  CustomerMessage: z.string().optional(),
  errorMessage: z.string().optional(),
});
const stkQuerySchema = z.object({
  MerchantRequestID: z.string().optional(),
  CheckoutRequestID: z.string().optional(),
  ResultCode: z.union([z.string(), z.number()]).optional(),
  ResultDesc: z.string().optional(),
});

async function darajaFetch(url: string, init: RequestInit): Promise<Response> {
  return fetch(url, { ...init, redirect: "manual", signal: AbortSignal.timeout(20_000) });
}

async function accessToken(config: MpesaConfig): Promise<string> {
  const response = await darajaFetch(`${mpesaBaseUrl(config.environment)}/oauth/v1/generate?grant_type=client_credentials`, {
    headers: { Authorization: `Basic ${btoa(`${config.consumerKey}:${config.consumerSecret}`)}`, Accept: "application/json" },
  });
  if (!response.ok) throw new Error("Daraja authentication failed");
  return oauthSchema.parse(await response.json()).access_token;
}

type PaymentTarget = {
  purpose: "membership" | "event" | "eac" | "monday" | "partner" | "kazi";
  targetId: string;
  userId?: string;
  amount: number;
  phone: string;
  description: string;
  membershipAction?: "join" | "upgrade" | "coordinator";
  targetMembershipType?: string;
  kaziTargetTier?: "county" | "national";
};

export type InitiatePaymentResult =
  | { ok: true; session: MpesaPaymentSession; message: string }
  | { ok: false; code: "pending" | "provider" | "storage"; message: string };

export async function reconcileClosedMpesaPrompt(
  client: SupabaseClient<Database>,
  config: MpesaConfig,
  payment: { id: string; checkout_request_id: string | null; provider_environment: string; updated_at: string },
): Promise<"cancelled" | "timeout" | null> {
  const checkoutId = payment.checkout_request_id;
  const now = Date.now();
  if (!checkoutId || config.environment !== payment.provider_environment || now - Date.parse(payment.updated_at) < 12_000) return null;
  // Use the timestamp to limit concurrent status queries for the same payment.
  const { data: claimed } = await client.from("mpesa_payments").update({ updated_at: new Date(now).toISOString() })
    .eq("id", payment.id).eq("status", "pending").eq("updated_at", payment.updated_at).select("id").maybeSingle();
  if (!claimed) return null;
  const code = await queryStkResultCode(config, checkoutId);
  if (code !== "1032" && code !== "1037") return null;
  const status = code === "1032" ? "cancelled" : "timeout";
  const completedAt = new Date().toISOString();
  const { data: closed } = await client.from("mpesa_payments").update({
    status,
    result_code: Number(code),
    result_description: status === "cancelled" ? "The M-Pesa request was cancelled." : "The M-Pesa request timed out.",
    completed_at: completedAt,
    updated_at: completedAt,
  }).eq("id", payment.id).eq("status", "pending").eq("checkout_request_id", checkoutId).select("id").maybeSingle();
  return closed ? status : null;
}

export async function initiateDarajaPayment(
  client: SupabaseClient<Database>,
  config: MpesaConfig,
  target: PaymentTarget,
  origin: string,
): Promise<InitiatePaymentResult> {
  if (!/^https:\/\//i.test(origin)) return { ok: false, code: "provider", message: "M-Pesa requires a public secure website address." };
  const phone = mpesaPhone(target.phone);
  if (!phone) return { ok: false, code: "provider", message: "Enter a valid Kenyan M-Pesa phone number." };

  const targetColumn = target.purpose === "membership" ? "membership_application_id" : target.purpose === "eac" ? "eac_application_id" : target.purpose === "monday" ? "monday_registration_id" : target.purpose === "partner" ? "partner_application_id" : target.purpose === "kazi" ? "kazi_subscription_id" : "event_registration_id";
  const { data: active, error: activeError } = await client.from("mpesa_payments").select("id,status,checkout_request_id,provider_environment,updated_at")
    .eq(targetColumn, target.targetId).in("status", ["initiating", "pending"])
    .gte("created_at", new Date(Date.now() - 15 * 60 * 1000).toISOString()).limit(1);
  if (activeError) return { ok: false, code: "storage", message: "We couldn’t check the previous M-Pesa request. Please try again." };
  const previous = active?.[0];
  if (previous && (previous.status !== "pending" || !await reconcileClosedMpesaPrompt(client, config, previous))) {
    return { ok: false, code: "pending", message: "An M-Pesa prompt is still open. If you cancelled it on your phone, wait a few seconds and retry so we can check its status." };
  }

  const paymentId = crypto.randomUUID();
  const callbackToken = createPaymentToken();
  const statusToken = createPaymentToken();
  const [callbackTokenHash, statusTokenHash] = await Promise.all([hashPaymentToken(callbackToken), hashPaymentToken(statusToken)]);
  const accountReference = mpesaAccountReference(paymentId);
  const { error: insertError } = await client.from("mpesa_payments").insert({
    id: paymentId,
    purpose: target.purpose,
    membership_application_id: target.purpose === "membership" ? target.targetId : null,
    event_registration_id: target.purpose === "event" ? target.targetId : null,
    eac_application_id: target.purpose === "eac" ? target.targetId : null,
    monday_registration_id: target.purpose === "monday" ? target.targetId : null,
    partner_application_id: target.purpose === "partner" ? target.targetId : null,
    kazi_subscription_id: target.purpose === "kazi" ? target.targetId : null,
    kazi_target_tier: target.purpose === "kazi" ? target.kaziTargetTier ?? null : null,
    user_id: target.purpose === "event" ? null : target.userId ?? null,
    amount: target.amount,
    phone,
    account_reference: accountReference,
    provider_environment: config.environment,
    callback_token_hash: callbackTokenHash,
    status_token_hash: statusTokenHash,
    membership_action: target.membershipAction ?? "join",
    target_membership_type: target.targetMembershipType ?? null,
  });
  if (insertError) {
    console.error("M-Pesa payment record could not be created", insertError.message);
    return { ok: false, code: "storage", message: "The payment could not be prepared. Please try again." };
  }

  try {
    const token = await accessToken(config);
    const timestamp = mpesaTimestamp(new Date());
    const callbackUrl = new URL("/api/public/mpesa/callback", origin);
    callbackUrl.searchParams.set("paymentId", paymentId);
    callbackUrl.searchParams.set("token", callbackToken);
    const response = await darajaFetch(`${mpesaBaseUrl(config.environment)}/mpesa/stkpush/v1/processrequest`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({
        BusinessShortCode: config.shortcode,
        Password: password(config, timestamp),
        Timestamp: timestamp,
        TransactionType: "CustomerPayBillOnline",
        Amount: target.amount,
        PartyA: phone,
        PartyB: config.shortcode,
        PhoneNumber: phone,
        CallBackURL: callbackUrl.toString(),
        AccountReference: accountReference,
        TransactionDesc: target.description.slice(0, 90),
      }),
    });
    const result = stkResponseSchema.parse(await response.json());
    if (!response.ok || String(result.ResponseCode) !== "0" || !result.MerchantRequestID || !result.CheckoutRequestID) {
      throw new Error(result.errorMessage || "Daraja did not accept the STK Push");
    }
    const { error: updateError } = await client.from("mpesa_payments").update({
      status: "pending",
      merchant_request_id: result.MerchantRequestID,
      checkout_request_id: result.CheckoutRequestID,
      result_description: result.CustomerMessage || "Check your phone to complete payment.",
      updated_at: new Date().toISOString(),
    }).eq("id", paymentId);
    if (updateError) throw new Error("The accepted payment could not be linked");
    return {
      ok: true,
      session: { paymentId, statusToken },
      message: "Check your phone and enter your M-Pesa PIN.",
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Daraja is unavailable";
    console.error("Daraja STK Push failed", message);
    await client.from("mpesa_payments").update({
      status: "failed", result_description: "The M-Pesa prompt could not be started.", completed_at: new Date().toISOString(), updated_at: new Date().toISOString(),
    }).eq("id", paymentId);
    return { ok: false, code: "provider", message: "The M-Pesa prompt could not be started. No payment was confirmed; please try again." };
  }
}

export async function queryStkResultCode(config: MpesaConfig, checkoutRequestId: string): Promise<string | null> {
  try {
    const token = await accessToken(config);
    const timestamp = mpesaTimestamp(new Date());
    const response = await darajaFetch(`${mpesaBaseUrl(config.environment)}/mpesa/stkpushquery/v1/query`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({
        BusinessShortCode: config.shortcode,
        Password: password(config, timestamp),
        Timestamp: timestamp,
        CheckoutRequestID: checkoutRequestId,
      }),
    });
    if (!response.ok) return null;
    const result = stkQuerySchema.parse(await response.json());
    return result.CheckoutRequestID === checkoutRequestId && result.ResultCode !== undefined ? String(result.ResultCode) : null;
  } catch (error) {
    console.error("Daraja payment verification failed", error instanceof Error ? error.message : "Unknown provider error");
    return null;
  }
}

export async function verifySuccessfulStkWithDaraja(config: MpesaConfig, checkoutRequestId: string): Promise<boolean> {
  return await queryStkResultCode(config, checkoutRequestId) === "0";
}
