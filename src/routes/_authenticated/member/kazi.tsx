import { createFileRoute } from "@tanstack/react-router";
import { queryOptions } from "@tanstack/react-query";

import { KaziMemberDashboard } from "@/components/kazi-member-dashboard";
import { getMyKaziDashboard } from "@/lib/kazi.functions";

const kaziDashboardQuery = queryOptions({
  queryKey: ["my-kazi-dashboard"],
  queryFn: () => getMyKaziDashboard(),
});

export const Route = createFileRoute("/_authenticated/member/kazi")({
  staticData: { sitemap: false },
  loader: ({ context }) => context.queryClient.ensureQueryData(kaziDashboardQuery),
  head: () => ({ meta: [
    { title: "My BNAK KAZI Dashboard — Referrals, Sales & Commissions" },
    { name: "description", content: "Manage BNAK KAZI opportunities, referral links, verified sales, commissions, partner listings and monthly subscriptions." },
    { property: "og:title", content: "My BNAK KAZI Dashboard" },
    { property: "og:description", content: "Private BNAK member and partner opportunity management." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  component: KaziDashboardPage,
});

function KaziDashboardPage() {
  return <KaziMemberDashboard />;
}
