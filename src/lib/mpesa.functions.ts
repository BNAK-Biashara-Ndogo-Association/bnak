import { isReferrerInvalidError, REFERRER_INVALID_MESSAGE } from "@/lib/referral-rules";
import { membershipBenefitsUnlocked, membershipCanPay } from "@/lib/membership-status";
import { primaryMembershipApplication } from "@/lib/membership-application-rules";
import { membershipDiscount } from "@/lib/membership-discount";
import { COORDINATOR_FEE, upgradeOptions } from "@/lib/membership-upgrade";
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import type { SupabaseClient } from "@supabase/supabase-js";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { Database } from "@/integrations/supabase/types";
import { eventFee, eventRegistrationProfile, eventRegistrationSchema } from "@/lib/event-rules";
import { EVENTS, getMembershipTier } from "@/lib/site-data";
import { formatIssues, isKenyanPhone } from "@/lib/form-rules";
import { submissionsClient } from "@/lib/site-forms.functions";
import { createMpesaConfig, MPESA_CALLBACK_ORIGIN, MPESA_PAYMENT_STATUSES, paymentStatusRequestSchema } from "@/lib/mpesa-rules";
import { hashPaymentToken, initiateDarajaPayment, paymentTokensEqual, reconcileClosedMpesaPrompt } from "@/lib/mpesa.server";

const membershipPaymentRequest = z.object({
  applicationId: z.string().uuid(),
  phone: z.string().trim().max(20).refine(isKenyanPhone, "Enter a valid Kenyan M-Pesa phone number").optional(),
  discountCode: z.string().trim().max(64).optional(),
});

export const startMembershipMpesaPayment = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => membershipPaymentRequest.strict().parse(input))
  .handler(async ({ data, context }) => {
    const { data: application, error } = await context.supabase.from("membership_applications")
      .select("id,user_id,phone,membership_type,payment_status,membership_expires_at")
      // The applicant's own application, or one this helper registered for them.
      .eq("id", data.applicationId).or(`user_id.eq.${context.userId},registered_by.eq.${context.userId}`).maybeSingle();
    if (error || !application) return { ok: false as const, code: "not_found" as const, message: "Your membership application could not be found." };
    if (application.user_id === context.userId) {
      const { data: ownedApplications, error: membershipCheckError } = await context.supabase.from("membership_applications")
        .select("id,payment_status")
        .eq("user_id", context.userId)
        .order("created_at", { ascending: false });
      if (membershipCheckError) {
        console.error("Existing membership application check failed", membershipCheckError.message);
        return { ok: false as const, code: "storage" as const, message: "We couldn’t verify your existing membership. No payment was requested; please try again." };
      }
      const primaryApplication = primaryMembershipApplication(ownedApplications ?? []);
      if (primaryApplication && primaryApplication.id !== application.id) {
        return { ok: false as const, code: "already_paid" as const, message: "Your account already has a primary membership application. Manage payment, renewal or eligible upgrades from that application instead of paying for another package." };
      }
    }
    return requestMembershipPayment(application, data, application.user_id ?? context.userId);
  });

export const startGuestMembershipPayment = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => membershipPaymentRequest.extend({ token: z.string().uuid() }).strict().parse(input))
  .handler(async ({ data }) => {
    const { guestRegistrationToken, guestRegistrationOwner } = await import("./guest-registration.server");
    const token = guestRegistrationToken.safeParse(data.token);
    if (!token.success) return { ok: false as const, code: "not_found" as const, message: "Your guest checkout session is unavailable." };
    const ownerId = guestRegistrationOwner(token.data);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: application, error } = await supabaseAdmin.from("membership_applications")
      .select("id,user_id,phone,membership_type,payment_status,membership_expires_at")
      .eq("id", data.applicationId).eq("registered_by", ownerId).maybeSingle();
    if (error || !application) return { ok: false as const, code: "not_found" as const, message: "Your guest checkout session is unavailable." };
    if (application.user_id || application.payment_status === "recorded") return { ok: false as const, code: "already_paid" as const, message: "Payment has already been recorded for this registration." };
    return requestMembershipPayment(application, data, ownerId);
  });

async function requestMembershipPayment(
  application: Pick<Database["public"]["Tables"]["membership_applications"]["Row"], "id" | "phone" | "membership_type" | "payment_status" | "membership_expires_at">,
  data: z.infer<typeof membershipPaymentRequest>,
  payerId: string,
) {
  if (!membershipCanPay(application)) return { ok: false as const, code: "already_paid" as const, message: "Your membership is active. Renewal opens 30 days before it expires." };
  const tier = getMembershipTier(application.membership_type);
  if (!tier) return { ok: false as const, code: "invalid" as const, message: "The selected membership package is unavailable." };
  const renewal = application.payment_status === "recorded";
  const discount = membershipDiscount(data.discountCode ?? "", tier.id, renewal);
  if (discount === null) return { ok: false as const, code: "invalid" as const, message: "This discount code is only valid for a first Micro Business membership payment." };
  const config = createMpesaConfig({
    consumerKey: process.env["MPESA_CONSUMER_KEY"],
    consumerSecret: process.env["MPESA_CONSUMER_SECRET"],
    passkey: process.env["MPESA_PASSKEY"],
    shortcode: process.env["MPESA_SHORTCODE"],
    environment: process.env["MPESA_ENVIRONMENT"],
  });
  if (!config) return { ok: false as const, code: "not_configured" as const, message: "Your application is saved. M-Pesa setup is not complete, so no payment has been collected." };
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return initiateDarajaPayment(supabaseAdmin, config, {
    purpose: "membership",
    targetId: application.id,
    userId: payerId,
    amount: tier.amount - discount,
    phone: data.phone || application.phone,
    description: `BNAK ${tier.name} membership${renewal ? " renewal" : ""}`,
  }, MPESA_CALLBACK_ORIGIN);
}

function loadMpesaConfig() {
  return createMpesaConfig({
    consumerKey: process.env["MPESA_CONSUMER_KEY"],
    consumerSecret: process.env["MPESA_CONSUMER_SECRET"],
    passkey: process.env["MPESA_PASSKEY"],
    shortcode: process.env["MPESA_SHORTCODE"],
    environment: process.env["MPESA_ENVIRONMENT"],
  });
}

// Keep this extension until the generated Supabase types include the discard RPC.
type DatabaseWithDiscard = Database & {
  public: {
    Functions: {
      discard_unpaid_membership_application: {
        Args: { p_application_id: string };
        Returns: "discarded" | "payment_open" | "protected";
      };
    };
  };
};

export const discardMembershipApplication = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ applicationId: z.string().uuid() }).strict().parse(input))
  .handler(async ({ data, context }) => {
    const client: SupabaseClient<DatabaseWithDiscard> = context.supabase;
    const args = { p_application_id: data.applicationId };
    let { data: outcome, error } = await client.rpc("discard_unpaid_membership_application", args);
    const config = outcome === "payment_open" ? loadMpesaConfig() : null;
    if (config) {
      // The RPC has already established that the signed-in member owns this application.
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      const { data: payment } = await supabaseAdmin.from("mpesa_payments")
        .select("id,checkout_request_id,provider_environment,updated_at")
        .eq("membership_application_id", data.applicationId)
        .eq("status", "pending")
        .order("created_at", { ascending: true }).limit(1).maybeSingle();
      if (payment && await reconcileClosedMpesaPrompt(supabaseAdmin, config, payment)) {
        ({ data: outcome, error } = await client.rpc("discard_unpaid_membership_application", args));
      }
    }
    if (error?.code === "PGRST202") {
      return { ok: false as const, message: "Application discard is currently unavailable. Please try again later." };
    }
    if (error) throw new Error("Membership application discard failed.");
    if (outcome === "discarded") return { ok: true as const };
    return {
      ok: false as const,
      message: outcome === "payment_open"
        ? "An M-Pesa payment is still open. Wait for it to finish before discarding your application."
        : "This application could not be discarded. Refresh your membership details and check its payment status.",
    };
  });

/** Upgrade (never downgrade) or Coordinator status on the member's existing paid membership. */
export const startMembershipAddOnPayment = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({
    applicationId: z.string().uuid(),
    action: z.enum(["upgrade", "coordinator"]),
    targetType: z.string().max(20).optional(),
    phone: z.string().trim().max(20).refine(isKenyanPhone, "Enter a valid Kenyan M-Pesa phone number").optional(),
  }).strict().parse(input))
  .handler(async ({ data, context }) => {
    const { data: application, error } = await context.supabase.from("membership_applications")
      .select("id,phone,membership_type,payment_status,membership_expires_at")
      .eq("id", data.applicationId).eq("user_id", context.userId).maybeSingle();
    if (error || !application) return { ok: false as const, code: "not_found" as const, message: "Your membership could not be found." };
    if (!membershipBenefitsUnlocked(application)) return { ok: false as const, code: "inactive" as const, message: "Only active, paid members can upgrade or become a Coordinator. Pay or renew your membership first." };
    let amount = COORDINATOR_FEE;
    let description = "BNAK Coordinator status";
    if (data.action === "upgrade") {
      const option = upgradeOptions(application.membership_type).find((o) => o.id === data.targetType);
      if (!option) return { ok: false as const, code: "invalid" as const, message: "You can only upgrade to a higher category." };
      amount = option.fee;
      description = `BNAK upgrade to ${option.name}`;
    }
    const config = loadMpesaConfig();
    if (!config) return { ok: false as const, code: "not_configured" as const, message: "M-Pesa setup is not complete, so no payment has been collected." };
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    return initiateDarajaPayment(supabaseAdmin, config, {
      purpose: "membership",
      targetId: application.id,
      userId: context.userId,
      amount,
      phone: data.phone || application.phone,
      description,
      membershipAction: data.action,
      ...(data.action === "upgrade" && data.targetType ? { targetMembershipType: data.targetType } : {}),
    }, MPESA_CALLBACK_ORIGIN);
  });

export const startEventMpesaPayment = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => input)
  .handler(async ({ data }) => {
    const parsed = eventRegistrationSchema.safeParse(data);
    if (!parsed.success) return { ok: false as const, errors: formatIssues(parsed.error) };
    const input = parsed.data;
    if (input.companyWebsite) return { ok: false as const, errors: { form: "Please try again." } };
    if (!EVENTS.some((event) => event.date === input.eventKey)) return { ok: false as const, errors: { form: "This event could not be found." } };
    const publicClient = submissionsClient();
    const { data: fees, error: feeError } = await publicClient.from("event_fee_settings")
      .select("event_key,is_free,individual_fee,corporate_fee,group_fee").eq("event_key", input.eventKey).maybeSingle();
    if (feeError || !fees) return { ok: false as const, errors: { form: "Registration opens when this event’s fees are announced." } };
    const fee = eventFee(fees, input.category);
    if (fees.is_free || fee === 0) return { ok: false as const, errors: { form: "This is a free event; use free registration." } };
    if (fee === null) return { ok: false as const, errors: { category: "This registration category is not available." } };
    const config = createMpesaConfig({
      consumerKey: process.env["MPESA_CONSUMER_KEY"],
      consumerSecret: process.env["MPESA_CONSUMER_SECRET"],
      passkey: process.env["MPESA_PASSKEY"],
      shortcode: process.env["MPESA_SHORTCODE"],
      environment: process.env["MPESA_ENVIRONMENT"],
    });
    if (!config) return { ok: false as const, errors: { form: "M-Pesa setup is not complete. Paid registration has not been saved or confirmed." } };

    const registrationId = crypto.randomUUID();
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error: registrationError } = await supabaseAdmin.from("event_registrations").insert({
      id: registrationId,
      event_key: input.eventKey,
      full_name: input.fullName,
      email: input.email,
      phone: input.phone,
      category: input.category,
      organisation: input.organisation || null,
      attendees: input.category === "individual" ? 1 : input.attendees,
      fee,
      ...eventRegistrationProfile(input),
      status: "pending_payment",
    });
    if (registrationError) {
      console.error("Paid event registration could not be prepared", registrationError.message);
      if (isReferrerInvalidError(registrationError.message)) return { ok: false as const, errors: { referralInput: REFERRER_INVALID_MESSAGE } };
      return { ok: false as const, errors: { form: "The registration could not be prepared. No payment was requested." } };
    }
    const result = await initiateDarajaPayment(supabaseAdmin, config, {
      purpose: "event",
      targetId: registrationId,
      amount: fee,
      phone: input.phone,
      description: "BNAK event registration",
    }, MPESA_CALLBACK_ORIGIN);
    if (!result.ok) return { ok: false as const, errors: { form: result.message }, registrationId };
    return { ok: true as const, registrationId, session: result.session, message: result.message };
  });

export const getMpesaPaymentStatus = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => paymentStatusRequestSchema.parse(input))
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: payment, error } = await supabaseAdmin.from("mpesa_payments")
      .select("id,purpose,status,amount,mpesa_receipt_number,status_token_hash,membership_application_id,event_registration_id,eac_application_id,monday_registration_id,partner_application_id,kazi_subscription_id,checkout_request_id,provider_environment,created_at,updated_at")
      .eq("id", data.paymentId).maybeSingle();
    const suppliedHash = await hashPaymentToken(data.statusToken);
    if (error || !payment || !paymentTokensEqual(suppliedHash, payment.status_token_hash)) {
      return { ok: false as const, message: "Payment status is unavailable for this link." };
    }
    let status = MPESA_PAYMENT_STATUSES.find((candidate) => candidate === payment.status);
    if (!status) return { ok: false as const, message: "Payment status is unavailable." };
    if (status === "pending" && Date.now() - Date.parse(payment.created_at) < 15 * 60_000) {
      const config = loadMpesaConfig();
      if (config) status = await reconcileClosedMpesaPrompt(supabaseAdmin, config, payment) ?? status;
    }
    if (status === "paid" && payment.purpose === "membership" && payment.membership_application_id) {
      try {
        const { completePaidAssistedMembership } = await import("@/lib/assisted-membership.server");
        await completePaidAssistedMembership(payment.membership_application_id);
      } catch (error) {
        console.error("Paid membership follow-up failed", error);
      }
    }
    return {
      ok: true as const,
      status,
      amount: payment.amount,
      receipt: payment.mpesa_receipt_number,
      reference: payment.purpose === "membership" ? payment.membership_application_id : payment.purpose === "eac" ? payment.eac_application_id : payment.purpose === "monday" ? payment.monday_registration_id : payment.purpose === "partner" ? payment.partner_application_id : payment.purpose === "kazi" ? payment.kazi_subscription_id : payment.event_registration_id,
    };
  });
