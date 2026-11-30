import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { submissionsClient } from "@/lib/site-forms.functions";
import { COMMISSION_STATUSES } from "@/lib/referral-rules";

/** Public check used by registration forms; reveals only whether the code belongs to an active member. */
export const checkReferralCode = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => z.object({ code: z.string().trim().min(3).max(40) }).parse(input))
  .handler(async ({ data }) => {
    const { data: valid, error } = await submissionsClient().rpc("is_valid_bnak_referrer", { p_input: data.code });
    if (error) return { valid: false };
    return { valid: valid === true };
  });

/** Signed-in member's referral identity and every commission across programmes. */
export const getMyReferralHub = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data: active } = await context.supabase.rpc("is_active_bnak_member", { _user_id: context.userId });
    if (active !== true) return { active: false as const };
    const [{ data: profile }, { data: commissions }] = await Promise.all([
      context.supabase.from("profiles").select("bnak_member_number").eq("id", context.userId).maybeSingle(),
      context.supabase.from("referral_commissions")
        .select("id,programme,description,base_amount,rate_percent,commission_amount,status,created_at,verified_at,approved_at,paid_at,payout_reference")
        .eq("member_id", context.userId).order("created_at", { ascending: false }).limit(500),
    ]);
    return {
      active: true as const,
      code: profile?.bnak_member_number ?? null,
      commissions: (commissions ?? []).map((row) => ({ ...row, base_amount: Number(row.base_amount), commission_amount: Number(row.commission_amount), rate_percent: row.rate_percent === null ? null : Number(row.rate_percent) })),
    };
  });

export const getAdminCommissions = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data: isAdmin } = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" });
    if (isAdmin !== true) throw new Error("Administrator access required.");
    const { data, error } = await context.supabase.from("referral_commissions")
      .select("id,programme,member_id,description,base_amount,rate_percent,commission_amount,status,created_at,payout_reference,admin_notes")
      .order("created_at", { ascending: false }).limit(1000);
    if (error) throw new Error("Commissions could not be loaded.");
    const ids = [...new Set((data ?? []).map((row) => row.member_id))];
    const { data: profiles } = ids.length
      ? await context.supabase.from("profiles").select("id,full_name,bnak_member_number").in("id", ids)
      : { data: [] as { id: string; full_name: string; bnak_member_number: string | null }[] };
    const byId = new Map((profiles ?? []).map((p) => [p.id, p]));
    return (data ?? []).map((row) => ({
      ...row, base_amount: Number(row.base_amount), commission_amount: Number(row.commission_amount),
      member_name: byId.get(row.member_id)?.full_name ?? "Member", member_number: byId.get(row.member_id)?.bnak_member_number ?? null,
    }));
  });

export const advanceCommission = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ id: z.string().uuid(), status: z.enum(COMMISSION_STATUSES), reference: z.string().trim().max(120).optional(), notes: z.string().trim().max(500).optional() }).parse(input))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase.rpc("advance_referral_commission", { p_id: data.id, p_status: data.status, p_reference: data.reference ?? "", p_notes: data.notes ?? "" });
    if (error) return { ok: false as const, message: error.message.includes("Administrator") ? "Administrator access required." : error.message };
    return { ok: true as const };
  });

const customerSchema = z.object({ listingId: z.string().uuid(), name: z.string().trim().min(2, "Enter the customer's name").max(120), phone: z.string().trim().min(9, "Enter the customer's phone").max(20), note: z.string().trim().max(500).optional() });

export const referKaziCustomer = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => customerSchema.parse(input))
  .handler(async ({ data, context }) => {
    const { data: code, error } = await context.supabase.rpc("refer_kazi_customer", { p_listing_id: data.listingId, p_name: data.name, p_phone: data.phone, p_note: data.note ?? "" });
    if (error) return { ok: false as const, message: error.message };
    return { ok: true as const, code: code ?? "" };
  });

export const getKaziCustomerReferrals = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data } = await context.supabase.from("kazi_customer_referrals")
      .select("id,listing_id,opportunity_id,member_id,partner_user_id,customer_name,customer_phone,note,created_at")
      .order("created_at", { ascending: false }).limit(500);
    const rows = data ?? [];
    const codes = new Map<string, string>();
    const oppIds = [...new Set(rows.map((r) => r.opportunity_id))];
    if (oppIds.length) {
      const { data: opps } = await context.supabase.from("kazi_opportunities").select("id,referral_code").in("id", oppIds);
      for (const o of opps ?? []) codes.set(o.id, o.referral_code);
    }
    return rows.map((r) => ({ ...r, referral_code: codes.get(r.opportunity_id) ?? null, mine: r.member_id === context.userId }));
  });
