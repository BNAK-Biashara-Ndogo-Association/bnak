import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { Json } from "@/integrations/supabase/types";
import { getMembershipTier } from "@/lib/site-data";

type KenyaDraftValues = { [key: string]: Json | undefined };

const draftSchema = z.object({
  applicationId: z.string().uuid(),
  tier: z.string().refine((tier) => !!getMembershipTier(tier), "Choose a valid membership package"),
  step: z.number().int().min(0).max(2),
  values: z.record(z.string(), z.unknown()).refine((values) => JSON.stringify(values).length <= 50_000, "The saved form is too large"),
}).strict();

export type RemoteKenyaDraft = {
  applicationId: string;
  tier: string;
  step: number;
  values: KenyaDraftValues;
  savedAt: number;
};

export const getKenyaKycDraft = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<RemoteKenyaDraft | null> => {
    const { data, error } = await context.supabase.from("kenya_kyc_drafts")
      .select("application_id,tier,step,values,updated_at")
      .eq("user_id", context.userId).maybeSingle();
    if (error) {
      console.error("Kenya KYC draft read failed", error.message);
      throw new Error("Your saved registration could not be loaded.");
    }
    if (!data) return null;
    return {
      applicationId: data.application_id,
      tier: data.tier,
      step: data.step,
      values: typeof data.values === "object" && data.values && !Array.isArray(data.values) ? data.values as KenyaDraftValues : {},
      savedAt: new Date(data.updated_at).getTime(),
    };
  });

export const saveKenyaKycDraft = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => draftSchema.parse(input))
  .handler(async ({ data, context }) => {
    const { data: saved, error } = await context.supabase.from("kenya_kyc_drafts").upsert({
      user_id: context.userId,
      application_id: data.applicationId,
      tier: data.tier,
      step: data.step,
      values: data.values as Json,
      updated_at: new Date().toISOString(),
    }, { onConflict: "user_id" }).select("updated_at").single();
    if (error || !saved) {
      console.error("Kenya KYC draft save failed", error?.message);
      return { ok: false as const };
    }
    return { ok: true as const, savedAt: new Date(saved.updated_at).getTime() };
  });

export const clearKenyaKycDraft = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { error } = await context.supabase.from("kenya_kyc_drafts").delete().eq("user_id", context.userId);
    if (error) {
      console.error("Kenya KYC draft clear failed", error.message);
      return { ok: false as const };
    }
    return { ok: true as const };
  });

export const getMembershipWelcome = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ applicationId: z.string().uuid().optional() }).strict().parse(input ?? {}))
  .handler(async ({ data, context }) => {
    // Own membership, or one this helper registered for someone else (row access enforces both).
    const base = context.supabase.from("membership_applications")
      .select("full_name,business_name,registered_business_name,membership_type,bnak_member_number,membership_expires_at,is_coordinator,coordinator_expires_at");
    const { data: application, error } = await (data.applicationId ? base.eq("id", data.applicationId) : base.eq("user_id", context.userId))
      .eq("payment_status", "recorded")
      .eq("status", "verified")
      .gt("membership_expires_at", new Date().toISOString())
      .order("membership_expires_at", { ascending: false })
      .limit(1).maybeSingle();
    if (error) {
      console.error("Membership welcome read failed", error.message);
      throw new Error("Your membership welcome could not be loaded.");
    }
    if (!application?.bnak_member_number || !application.membership_expires_at) return { found: false as const };
    const tier = getMembershipTier(application.membership_type);
    if (!tier) return { found: false as const };
    const coordinator = application.is_coordinator && !!application.coordinator_expires_at && new Date(application.coordinator_expires_at).getTime() > Date.now();
    return {
      found: true as const,
      member: {
        fullName: application.full_name,
        businessName: application.registered_business_name || application.business_name || application.full_name,
        memberNumber: application.bnak_member_number,
        category: coordinator ? `${tier.name} · BNAK Coordinator` : tier.name,
        packageName: tier.name,
        feeKes: tier.amount,
        benefits: tier.perks,
        expiresAt: application.membership_expires_at,
      },
    };
  });

/* ---------- Assisted registration ("Register someone else") drafts, owned by the helper ---------- */

export const getAssistedKycDraft = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<RemoteKenyaDraft | null> => {
    const { data, error } = await context.supabase.from("assisted_kyc_drafts")
      .select("application_id,tier,step,values,updated_at").eq("helper_id", context.userId).maybeSingle();
    if (error) throw new Error("The saved registration could not be loaded.");
    if (!data) return null;
    return {
      applicationId: data.application_id, tier: data.tier, step: data.step,
      values: typeof data.values === "object" && data.values && !Array.isArray(data.values) ? data.values as KenyaDraftValues : {},
      savedAt: new Date(data.updated_at).getTime(),
    };
  });

export const saveAssistedKycDraft = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => draftSchema.parse(input))
  .handler(async ({ data, context }) => {
    const savedAt = Date.now();
    const { error } = await context.supabase.from("assisted_kyc_drafts").upsert({
      helper_id: context.userId, application_id: data.applicationId, tier: data.tier, step: data.step,
      values: data.values as Json, updated_at: new Date(savedAt).toISOString(),
    }, { onConflict: "helper_id" });
    return error ? { ok: false as const } : { ok: true as const, savedAt };
  });

export const clearAssistedKycDraft = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { error } = await context.supabase.from("assisted_kyc_drafts").delete().eq("helper_id", context.userId);
    return error ? { ok: false as const } : { ok: true as const };
  });
