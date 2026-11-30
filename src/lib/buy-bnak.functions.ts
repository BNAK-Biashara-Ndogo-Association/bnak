import { createServerFn } from "@tanstack/react-start";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { campaignBusinessName, canGenerateBuyBnak, normalizeBuyBnakMemberNumber, type BuyBnakProfile } from "@/lib/buy-bnak-rules";
import { membershipBenefitsUnlocked } from "@/lib/membership-status";
import { submissionsClient } from "@/lib/site-forms.functions";

export type MyBuyBnakResult = { found: false } | { found: true; profile: BuyBnakProfile };

export const getMyBuyBnakProfile = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<MyBuyBnakResult> => {
    const { data: application, error } = await context.supabase
      .from("membership_applications")
      .select("business_name,registered_business_name,full_name,bnak_member_number,created_at,status,payment_status,membership_expires_at")
      .eq("user_id", context.userId)
      .not("bnak_member_number", "is", null)
      .eq("payment_status", "recorded")
      .order("membership_expires_at", { ascending: false, nullsFirst: false })
      .limit(1)
      .maybeSingle();

    if (error) {
      console.error("BUY BNAK member profile read failed", error.message);
      throw new Error("Your membership details could not be loaded. Please try again.");
    }
    if (!application?.bnak_member_number || application.status !== "verified" || !membershipBenefitsUnlocked(application)) return { found: false };

    const profile = {
      businessName: campaignBusinessName(application),
      memberNumber: application.bnak_member_number,
    };
    return canGenerateBuyBnak(profile) ? { found: true, profile } : { found: false };
  });

export const getPublicBuyBnakProfile = createServerFn({ method: "GET" })
  .inputValidator((input: unknown) => typeof input === "string" ? normalizeBuyBnakMemberNumber(input) : null)
  .handler(async ({ data: memberNumber }): Promise<BuyBnakProfile | null> => {
    if (!memberNumber) return null;
    const { data: profiles, error } = await submissionsClient().rpc("get_buy_bnak_member_profile", { _member_number: memberNumber });
    if (error) {
      console.error("BUY BNAK public profile read failed", error.message);
      return null;
    }
    const profile = profiles[0];
    return profile ? {
      businessName: profile.business_name,
      memberNumber: profile.member_number,
      location: [profile.estate, profile.ward, profile.constituency, profile.county].filter(Boolean).join(", "),
      status: profile.membership_status,
    } : null;
  });
