import { COORDINATOR_TIER, getMembershipTier } from "@/lib/site-data";

/** Mirrors public.membership_rank; equally priced categories share a rank. Never downgrades. */
export const UPGRADE_PATH = ["micro", "farmers", "sme", "startup", "growth"] as const;
const RANK: Record<string, number> = { genz: 0, micro: 1, coordinator: 2, farmers: 2, sme: 3, startup: 4, growth: 4, enterprise: 5 };

export function membershipRank(type: string) { return RANK[type] ?? 0; }

/** Categories a member may move up to, each priced as the difference from their current category. */
export function upgradeOptions(current: string) {
  const currentTier = getMembershipTier(current);
  if (!currentTier) return [];
  return UPGRADE_PATH.filter((id) => membershipRank(id) > membershipRank(current)).flatMap((id) => {
    const tier = getMembershipTier(id);
    return tier ? [{ id, name: tier.name, fee: tier.amount - currentTier.amount }] : [];
  }).filter((o) => o.fee > 0);
}

export const COORDINATOR_FEE = COORDINATOR_TIER.amount;
