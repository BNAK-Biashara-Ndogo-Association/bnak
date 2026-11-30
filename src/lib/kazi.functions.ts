import { createServerFn } from "@tanstack/react-start";
import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";

import type { Database } from "@/integrations/supabase/types";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { createMpesaConfig, MPESA_CALLBACK_ORIGIN } from "@/lib/mpesa-rules";
import { initiateDarajaPayment } from "@/lib/mpesa.server";
import { submissionsClient } from "@/lib/site-forms.functions";
import { kaziListingKindFields, kaziListingReviewSchema, kaziListingSchema, kaziMessageSchema, kaziMonthlyFee, kaziPaymentSchema, kaziSaleSchema, kaziTargetAllowed } from "@/lib/kazi-rules";

const PARTNER_COLUMNS = "id,reference,company_name,tier,county,phone,email,payment_status";

export const getPublicKaziListings = createServerFn({ method: "GET" }).handler(async () => {
  const client = submissionsClient();
  const { data: listings, error } = await client.rpc("get_public_kazi_listings");
  if (error) {
    console.error("Public KAZI listings failed", error.message);
    return { listings: [], error: "Opportunities are temporarily unavailable." };
  }
  const rows = listings ?? [];
  const paths = rows.map((listing) => listing.image_path);
  let signed: { path: string; signedUrl: string }[] = [];
  if (paths.length) {
    // Signing is limited to paths returned by the public, approved-listing function.
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data, error: signingError } = await supabaseAdmin.storage.from("bnak-kazi-images").createSignedUrls(paths, 3600);
    if (signingError) console.error("KAZI image signing failed", signingError.message);
    signed = (data ?? []).flatMap((item) => item.path && item.signedUrl ? [{ path: item.path, signedUrl: item.signedUrl }] : []);
  }
  const urls = new Map(signed.map((item) => [item.path, item.signedUrl]));
  return { listings: rows.map(({ image_path, ...listing }) => ({ ...listing, imageUrl: urls.get(image_path) ?? null })), error: null };
});

export const trackKaziReferral = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => z.object({ code: z.string().trim().toUpperCase().regex(/^KAZI-[A-Z0-9]{10}$/) }).strict().parse(input))
  .handler(async ({ data }) => {
    const { data: listingId, error } = await submissionsClient().rpc("record_kazi_referral", { p_code: data.code });
    if (error) return { ok: false as const, listingId: null };
    return { ok: !!listingId, listingId: listingId ?? null };
  });

export const getMyKaziDashboard = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const client = context.supabase;
    const { data: memberActive, error: memberError } = await client.rpc("is_active_bnak_member", { _user_id: context.userId });
    const { data: partners, error: partnerError } = await client.from("partner_applications").select(PARTNER_COLUMNS)
      .eq("user_id", context.userId).eq("payment_status", "paid").order("created_at", { ascending: false }).limit(20);
    const [opportunities, sales, visits] = await Promise.all([
      client.from("kazi_opportunities").select("id,listing_id,listing_title,referral_code,created_at").eq("member_id", context.userId).order("created_at", { ascending: false }).limit(200),
      client.from("kazi_sales").select("id,listing_id,listing_title,opportunity_id,member_id,partner_id,sale_reference,sale_amount,commission_amount,status,verified_at").order("created_at", { ascending: false }).limit(500),
      client.from("kazi_referral_visits").select("id,opportunity_id,listing_id,created_at").order("created_at", { ascending: false }).limit(1000),
    ]);
    let subscriptions: Awaited<ReturnType<typeof readOwnSubscriptions>> = [];
    let listings: Awaited<ReturnType<typeof readOwnListings>> = [];
    if (partners?.length) {
      [subscriptions, listings] = await Promise.all([readOwnSubscriptions(client, context.userId), readOwnListings(client, context.userId)]);
    }
    const failure = memberError || partnerError || opportunities.error || sales.error || visits.error;
    if (failure) {
      console.error("KAZI dashboard read failed", failure.message);
      throw new Error("Your KAZI dashboard could not be loaded. Please try again.");
    }
    return {
      memberActive: memberActive === true,
      partnerEligible: !!partners?.length,
      partnerApplications: partners ?? [],
      subscriptions,
      listings,
      opportunities: opportunities.data ?? [],
      sales: sales.data ?? [],
      visits: visits.data ?? [],
    };
  });

async function readOwnSubscriptions(client: SupabaseClient<Database>, userId: string) {
  const { data, error } = await client.from("kazi_subscriptions").select("id,partner_application_id,tier,county,status,current_period_start,current_period_end,payment_reference,paid_at,created_at")
    .eq("user_id", userId).order("created_at", { ascending: false }).limit(20);
  if (error) throw new Error("KAZI subscriptions could not be loaded");
  return data ?? [];
}

async function readOwnListings(client: SupabaseClient<Database>, userId: string) {
  const { data, error } = await client.from("kazi_listings").select("id,partner_application_id,title,kind,description,price,offers_commission,commission_type,commission_value,county,image_path,status,admin_notes,created_at,updated_at,stock_quantity,price_unit,availability,service_details,sales_verification,payment_terms,contact_channels")
    .eq("user_id", userId).order("created_at", { ascending: false }).limit(20);
  if (error) throw new Error("KAZI listings could not be loaded");
  return data ?? [];
}

export const getMemberKaziCommissions = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    // The database returns rows only for active BNAK members.
    const { data, error } = await context.supabase.rpc("get_member_kazi_commissions");
    if (error) return { commissions: [] };
    return { commissions: (data ?? []).map((row) => ({ listingId: row.listing_id, type: row.commission_type, value: Number(row.commission_value), salesVerification: row.sales_verification, paymentTerms: row.payment_terms })) };
  });

export const getKaziPartnerContact = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ listingId: z.string().uuid() }).strict().parse(input))
  .handler(async ({ data, context }) => {
    const { data: contacts, error } = await context.supabase.rpc("get_kazi_partner_contact", { p_listing_id: data.listingId });
    if (error || !contacts?.[0]) return { ok: false as const, message: "Partner contacts are available only to active BNAK members." };
    const { contact_channels, ...rest } = contacts[0];
    return { ok: true as const, contact: { ...rest, channels: Array.isArray(contact_channels) ? (contact_channels as { type: "whatsapp" | "phone" | "sms" | "email"; value: string }[]) : [] } };
  });

export const joinKaziOpportunity = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ listingId: z.string().uuid() }).strict().parse(input))
  .handler(async ({ data, context }) => {
    const { data: code, error } = await context.supabase.rpc("join_kazi_opportunity", { p_listing_id: data.listingId });
    if (error || !code) return { ok: false as const, message: "Joining requires an active BNAK membership and an available opportunity." };
    return { ok: true as const, referralCode: code };
  });

export const startKaziPayment = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => kaziPaymentSchema.parse(input))
  .handler(async ({ data, context }) => {
    const client = context.supabase;
    const { data: partner } = await client.from("partner_applications").select("id,tier,county,phone,company_name,payment_status")
      .eq("id", data.partnerApplicationId).eq("user_id", context.userId).eq("payment_status", "paid").maybeSingle();
    if (!partner) return { ok: false as const, message: "KAZI subscriptions are available only to approved, paid County and National Partners." };
    const { data: existing } = await client.from("kazi_subscriptions").select("id,tier,status").eq("partner_application_id", partner.id).eq("user_id", context.userId).maybeSingle();
    if (existing?.status === "suspended") return { ok: false as const, message: "This KAZI subscription is suspended. Contact BNAK for assistance." };
    if (!kaziTargetAllowed({ partnerTier: partner.tier, currentTier: existing?.tier, targetTier: data.targetTier })) {
      return { ok: false as const, message: existing ? "KAZI coverage can be upgraded from County to National, not downgraded." : "Start with the coverage on your approved partner registration." };
    }
    let subscriptionId = existing?.id;
    if (!subscriptionId) {
      subscriptionId = crypto.randomUUID();
      const { error } = await client.from("kazi_subscriptions").insert({
        id: subscriptionId, partner_application_id: partner.id, user_id: context.userId, tier: data.targetTier,
        county: data.targetTier === "county" ? partner.county : null, status: "pending",
      });
      if (error) return { ok: false as const, message: "The KAZI subscription could not be prepared. Please try again." };
    }
    const config = createMpesaConfig({
      consumerKey: process.env["MPESA_CONSUMER_KEY"], consumerSecret: process.env["MPESA_CONSUMER_SECRET"],
      passkey: process.env["MPESA_PASSKEY"], shortcode: process.env["MPESA_SHORTCODE"], environment: process.env["MPESA_ENVIRONMENT"],
    });
    if (!config) return { ok: false as const, message: "M-Pesa setup is not complete. No payment has been collected." };
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const result = await initiateDarajaPayment(supabaseAdmin, config, {
      purpose: "kazi", targetId: subscriptionId, userId: context.userId, amount: kaziMonthlyFee(data.targetTier), phone: data.phone || partner.phone,
      description: `BNAK KAZI ${data.targetTier} monthly subscription`, kaziTargetTier: data.targetTier,
    }, MPESA_CALLBACK_ORIGIN);
    if (!result.ok) return result;
    return { ...result, subscriptionId, reference: `BNAK-K-${subscriptionId.replaceAll("-", "").slice(0, 8).toUpperCase()}` };
  });

export const saveKaziListing = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => kaziListingSchema.parse(input))
  .handler(async ({ data, context }) => {
    if (!data.imagePath.startsWith(`${context.userId}/${data.id}/`)) return { ok: false as const, message: "Upload the listing image before saving." };
    const { data: subscription } = await context.supabase.from("kazi_subscriptions").select("id")
      .eq("partner_application_id", data.partnerApplicationId).eq("user_id", context.userId).eq("status", "active")
      .gt("current_period_end", new Date().toISOString()).maybeSingle();
    if (!subscription) return { ok: false as const, message: "An active KAZI subscription is required before managing listings." };
    const values = {
      title: data.title, kind: data.kind, description: data.description, price: data.price,
      offers_commission: data.offersCommission, commission_type: data.offersCommission ? data.commissionType : "fixed", commission_value: data.offersCommission ? data.commissionValue : 0, image_path: data.imagePath, ...kaziListingKindFields(data),
      sales_verification: data.salesVerification, payment_terms: data.paymentTerms, contact_channels: data.contactChannels,
      updated_at: new Date().toISOString(),
    };
    const { data: existing } = await context.supabase.from("kazi_listings").select("id").eq("id", data.id).eq("user_id", context.userId).maybeSingle();
    const result = existing
      ? await context.supabase.from("kazi_listings").update(values).eq("id", data.id).eq("user_id", context.userId).select("id,status").maybeSingle()
      : await context.supabase.from("kazi_listings").insert({ id: data.id, partner_application_id: data.partnerApplicationId, user_id: context.userId, ...values, status: "pending" }).select("id,status").maybeSingle();
    if (result.error || !result.data) {
      console.error("KAZI listing save failed", result.error?.message ?? "No row returned");
      return { ok: false as const, message: "The listing could not be saved. Check the five-listing limit and try again." };
    }
    // The database sends key changes back for approval; stock/availability-only edits stay live.
    const message = result.data.status === "pending" ? "Listing submitted for BNAK administrator approval." : "Listing updated. It stays live because no key details changed.";
    return { ok: true as const, id: result.data.id, status: result.data.status, message };
  });

export const reviewKaziListing = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => kaziListingReviewSchema.parse(input))
  .handler(async ({ data, context }) => {
    const { data: admin, error: roleError } = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" });
    if (roleError || admin !== true) return { ok: false as const, error: "Administrator access is required." };
    const { error } = await context.supabase.from("kazi_listings").update({
      status: data.status, admin_notes: data.notes || null, reviewed_by: context.userId, reviewed_at: new Date().toISOString(), updated_at: new Date().toISOString(),
    }).eq("id", data.id);
    if (error) return { ok: false as const, error: "The listing review could not be saved." };
    return { ok: true as const };
  });

export const verifyKaziSale = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => kaziSaleSchema.parse(input))
  .handler(async ({ data, context }) => {
    const { data: saleId, error } = await context.supabase.rpc("verify_kazi_sale", {
      p_listing_id: data.listingId, p_referral_code: data.referralCode, p_sale_reference: data.saleReference, p_sale_amount: data.saleAmount,
    });
    if (error || !saleId) {
      const message = error?.message.includes("Referral code") ? "That referral code does not belong to the selected listing."
        : error?.message.includes("duplicate key") ? "This sale reference has already been verified."
          : "The sale could not be verified. Check the listing, subscription and sale details.";
      return { ok: false as const, message };
    }
    return { ok: true as const, saleId };
  });

export const getKaziListingHistory = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ listingId: z.string().uuid() }).strict().parse(input))
  .handler(async ({ data, context }) => {
    // Owner-or-admin access is enforced by the history table's policy.
    const { data: rows, error } = await context.supabase.from("kazi_listing_history").select("id,action,status,changes,changed_by,created_at")
      .eq("listing_id", data.listingId).order("created_at", { ascending: false }).limit(100);
    if (error) throw new Error("Edit history could not be loaded.");
    return (rows ?? []).map((row) => ({ ...row, fields: row.action === "insert" ? ["created"] : Object.keys((row.changes ?? {}) as Record<string, unknown>) }));
  });

export const getKaziChat = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ listingId: z.string().uuid().nullable().default(null) }).strict().parse(input))
  .handler(async ({ data, context }) => {
    // Only the member, the listing partner and admins can read a thread (row-level policy).
    let query = context.supabase.from("kazi_listing_messages").select("id,listing_id,member_id,partner_user_id,sender_id,body,created_at")
      .order("created_at", { ascending: true }).limit(500);
    if (data.listingId) query = query.eq("listing_id", data.listingId);
    const { data: rows, error } = await query;
    if (error) throw new Error("Messages could not be loaded.");
    return { userId: context.userId, messages: rows ?? [] };
  });

export const sendKaziMessage = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => kaziMessageSchema.parse(input))
  .handler(async ({ data, context }) => {
    const { data: id, error } = await context.supabase.rpc("send_kazi_message", { p_listing_id: data.listingId, p_member_id: data.memberId as string, p_body: data.body });
    if (error || !id) {
      return { ok: false as const, message: error?.message.includes("membership") ? "Chat with Partner is available only to active BNAK members." : "Your message could not be sent. Please try again." };
    }
    return { ok: true as const, id };
  });
