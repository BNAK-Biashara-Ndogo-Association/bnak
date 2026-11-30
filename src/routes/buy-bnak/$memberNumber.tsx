import { queryOptions, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, ShoppingBag } from "lucide-react";

import { Button } from "@/components/ui/button";
import { getPublicBuyBnakProfile } from "@/lib/buy-bnak.functions";
import { BUY_BNAK_COPY } from "@/lib/buy-bnak-rules";
import { MEMBERSHIP_STATUS_LABEL, type MembershipStatus } from "@/lib/membership-status";

const STATUS_TONE: Record<string, string> = {
  ACTIVE: "bg-brand-green text-primary-foreground", EXPIRING_SOON: "bg-accent text-accent-foreground",
  EXPIRED: "bg-destructive text-destructive-foreground", PENDING_RENEWAL: "bg-primary text-primary-foreground",
};

const publicProfileQuery = (memberNumber: string) => queryOptions({
  queryKey: ["buy-bnak-public-profile", memberNumber],
  queryFn: () => getPublicBuyBnakProfile({ data: memberNumber }),
});

export const Route = createFileRoute("/buy-bnak/$memberNumber")({
  staticData: { sitemap: false },
  loader: ({ context, params }) => context.queryClient.ensureQueryData(publicProfileQuery(params.memberNumber)),
  head: ({ loaderData }) => {
    const businessName = loaderData?.businessName;
    return { meta: [
      { title: businessName ? `${businessName} — Proud BNAK Member` : "BNAK member campaign profile" },
      { name: "description", content: businessName ? `Support ${businessName} and join the BUY BNAK movement to grow Kenyan small businesses.` : "A BNAK member campaign profile." },
      { property: "og:title", content: businessName ? `${businessName} — Proud BNAK Member` : "BUY BNAK" },
      { property: "og:description", content: BUY_BNAK_COPY.message },
      { property: "og:type", content: "profile" },
      { name: "twitter:card", content: "summary" },
    ] };
  },
  component: PublicBuyBnakProfile,
});

function PublicBuyBnakProfile() {
  const { memberNumber } = Route.useParams();
  const { data: profile } = useSuspenseQuery(publicProfileQuery(memberNumber));

  if (!profile) return <section className="mx-auto max-w-xl px-5 py-16 text-center">
    <h1 className="mt-6 font-display text-3xl font-extrabold text-primary">Campaign profile not found</h1>
    <p className="mt-3 text-muted-foreground">Check the member number or scan the QR code on the member’s poster again.</p>
    <Button asChild className="mt-6 rounded-full"><Link to="/buy-bnak">About BUY BNAK</Link></Button>
  </section>;

  return <section className="mx-auto max-w-3xl px-5 py-10 md:py-16">
    <div className="overflow-hidden rounded-3xl border bg-card text-center">
      <div className="brand-rule h-2" />
      <div className="p-6 md:p-10">
        <p className="mt-5 text-sm font-extrabold tracking-wide text-accent">{BUY_BNAK_COPY.proud}</p>
        <h1 className="mt-2 break-words font-display text-4xl font-extrabold text-primary md:text-5xl">{profile.businessName}</h1>
        <p className="mt-3 font-mono text-lg font-bold text-muted-foreground">Member No. {profile.memberNumber}</p>
        {profile.location ? <p className="mt-1 text-sm text-muted-foreground">{profile.location}</p> : null}
        {profile.status ? <p className={`mx-auto mt-4 w-fit rounded-full px-4 py-1.5 text-sm font-extrabold ${STATUS_TONE[profile.status] ?? "bg-secondary text-primary"}`}>Membership: {MEMBERSHIP_STATUS_LABEL[profile.status as MembershipStatus] ?? profile.status}</p> : null}
        <h2 className="mt-8 font-display text-2xl font-extrabold text-primary">{BUY_BNAK_COPY.title}</h2>
        <p className="mt-5 leading-7 text-muted-foreground">{BUY_BNAK_COPY.message}</p>
        <p className="mt-5 font-display text-xl font-bold text-accent">{BUY_BNAK_COPY.together}</p>
        <Button asChild size="lg" className="mt-8 h-12 rounded-full px-7"><Link to="/buy-bnak"><ShoppingBag /> Join the movement <ArrowRight /></Link></Button>
      </div>
    </div>
    <p className="mt-4 text-center text-xs text-muted-foreground">Status and business details are live from BNAK records. No private contact or identity details are shown.</p>
  </section>;
}
