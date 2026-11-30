import { createFileRoute } from "@tanstack/react-router";
import { queryOptions } from "@tanstack/react-query";

import { KaziMarketplace } from "@/components/kazi-marketplace";
import { getPublicKaziListings } from "@/lib/kazi.functions";

const publicKaziQuery = queryOptions({
  queryKey: ["public-kazi-listings"],
  queryFn: () => getPublicKaziListings(),
  staleTime: 5 * 60 * 1000,
});

export const Route = createFileRoute("/kazi")({
  staticData: { sitemap: true },
  validateSearch: (search: Record<string, unknown>): { ref?: string } =>
    typeof search["ref"] === "string" && /^KAZI-[A-Z0-9]{10}$/i.test(search["ref"]) ? { ref: search["ref"].toUpperCase() } : {},
  loader: ({ context }) => context.queryClient.ensureQueryData(publicKaziQuery),
  head: () => ({ meta: [
    { title: "BNAK KAZI — Products, Services & Member Opportunities" },
    { name: "description", content: "Browse approved County and National Partner products and services on BNAK KAZI. Active BNAK members can access partner contacts, join opportunities and earn referral commissions." },
    { property: "og:title", content: "BNAK KAZI — Products, Services & Member Opportunities" },
    { property: "og:description", content: "Discover Kenyan partner offers and member referral opportunities across the counties and nationwide." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary_large_image" },
  ] }),
  component: KaziPage,
});

function KaziPage() {
  const { ref } = Route.useSearch();
  return <KaziMarketplace referral={ref} />;
}
