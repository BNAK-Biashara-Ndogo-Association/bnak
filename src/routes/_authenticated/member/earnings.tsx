import { createFileRoute } from "@tanstack/react-router";
import { queryOptions, useSuspenseQuery } from "@tanstack/react-query";
import { PageHeader } from "@/components/site-parts";
import { ReferralEarnings } from "@/components/referral-earnings";
import { getMyReferralHub } from "@/lib/referrals.functions";

const earningsQuery = queryOptions({ queryKey: ["my-referral-hub"], queryFn: () => getMyReferralHub() });
export const Route = createFileRoute("/_authenticated/member/earnings")({
  staticData: { sitemap: false },
  loader: ({ context }) => context.queryClient.ensureQueryData(earningsQuery),
  head: () => ({ meta: [
    { title: "Member Earnings & Referrals — BNAK" },
    { name: "description", content: "Your BNAK referral identity, programme commission rates and verified earnings." },
    { property: "og:title", content: "Member Earnings & Referrals — BNAK" },
    { property: "og:description", content: "Track your own membership, event, Biashara Monday and KAZI commissions." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" },
  ] }),
  component: Earnings,
});
function Earnings() {
  const { data } = useSuspenseQuery(earningsQuery);
  return <><PageHeader eyebrow="Member account" title="My earnings" intro={null} /><section className="mx-auto max-w-5xl px-5 py-8"><ReferralEarnings hub={data} /></section></>;
}
