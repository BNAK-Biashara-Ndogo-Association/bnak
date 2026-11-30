import { createFileRoute } from "@tanstack/react-router";
import { queryOptions, useSuspenseQuery } from "@tanstack/react-query";
import { Building2, MapPin, Search, SlidersHorizontal } from "lucide-react";

import { PageHeader, Section } from "@/components/site-parts";
import { PartnerRegistration } from "@/components/partner-registration";
import { Button } from "@/components/ui/button";
import { NEWS, COUNTIES } from "@/lib/site-data";
import { getPublicPartners } from "@/lib/partner.functions";
import { filterPublicPartners } from "@/lib/partner-rules";

type PartnerSearch = {
  tier?: "county" | "national";
  name?: string;
  level?: string;
  county?: string;
  area?: string;
  organisationType?: string;
};

const textSearch = (value: unknown) => typeof value === "string" ? value.trim().slice(0, 120) || undefined : undefined;
const publicPartnersQuery = queryOptions({
  queryKey: ["public-partner-directory"],
  queryFn: () => getPublicPartners(),
  staleTime: 60_000,
});
const filterInput = "mt-1.5 min-h-12 w-full rounded-xl border bg-background px-3 py-2.5 text-base outline-none focus:border-primary focus:ring-2 focus:ring-ring/40 sm:text-sm";

export const Route = createFileRoute("/partners")({
  staticData: { sitemap: true },
  head: () => ({ meta: [
    { title: "BNAK Partnerships & News — Partner with Kenyan SMEs" },
    { name: "description", content: "Explore approved BNAK County and National Partners, filter by location and partnership area, or register your company and pay online." },
    { property: "og:title", content: "BNAK Partnerships & News — Partner with Kenyan SMEs" },
    { property: "og:description", content: "Explore approved BNAK County and National Partners, filter by location and partnership area, or register your company and pay online." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary_large_image" },
  ] }),
  validateSearch: (search: Record<string, unknown>): PartnerSearch => {
    const name = textSearch(search["name"]);
    const county = textSearch(search["county"]);
    const area = textSearch(search["area"]);
    const organisationType = textSearch(search["organisationType"]);
    return {
      ...(search["tier"] === "county" || search["tier"] === "national" ? { tier: search["tier"] } : {}),
      ...(name ? { name } : {}),
      ...(search["level"] === "county" || search["level"] === "national" ? { level: search["level"] } : {}),
      ...(county ? { county } : {}),
      ...(area ? { area } : {}),
      ...(organisationType ? { organisationType } : {}),
    };
  },
  loader: ({ context }) => context.queryClient.ensureQueryData(publicPartnersQuery),
  component: Partners,
  errorComponent: ({ error }) => <div role="alert" className="mx-auto max-w-3xl px-5 py-16 text-center text-destructive">{error instanceof Error ? error.message : String(error)}</div>,
  notFoundComponent: () => <div className="mx-auto max-w-3xl px-5 py-16 text-center">This partnerships page could not be found.</div>,
});

function Partners() {
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const { data } = useSuspenseQuery(publicPartnersQuery);
  const filters = {
    name: search.name ?? "",
    level: search.level ?? "all",
    county: search.county ?? "all",
    area: search.area ?? "",
    organisationType: search.organisationType ?? "all",
  };
  const partners = filterPublicPartners(data.partners, filters);
  const organisationTypes = [...new Set(data.partners.flatMap((partner) => partner.organisation_type ? [partner.organisation_type] : []))].sort((a, b) => a.localeCompare(b));
  const hasFilters = Object.entries(filters).some(([key, value]) => key === "level" || key === "county" || key === "organisationType" ? value !== "all" : value !== "");

  function updateFilter(key: keyof Omit<PartnerSearch, "tier">, value: string) {
    void navigate({ search: (current) => {
      const next = { ...current };
      if (value && value !== "all") next[key] = value;
      else delete next[key];
      return next;
    }, replace: true });
  }

  return (
    <>
      <PageHeader
        eyebrow="Ushirikiano"
        title="Available partnerships"
        intro="Reach KYC-verified MSMEs in all 47 counties. Register your company and pay online in minutes."
      />
      <Section title="Our partners" kicker="Browse approved and active BNAK partners. National Partners serve all 47 counties; County Partners serve their named county.">
        <div className="mt-6 rounded-2xl border bg-card p-4 sm:p-5">
          <h3 className="flex items-center gap-2 font-display text-lg font-bold text-primary"><SlidersHorizontal className="h-5 w-5" /> Search &amp; filter partners</h3>
          <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <label className="text-sm font-semibold">Partner name
              <span className="relative block"><Search className="pointer-events-none absolute left-3 top-4 h-4 w-4 text-muted-foreground" /><input className={`${filterInput} pl-9`} value={filters.name} onChange={(event) => updateFilter("name", event.target.value)} placeholder="Search by partner name" /></span>
            </label>
            <label className="text-sm font-semibold">Partnership level
              <select aria-label="Partnership level" className={filterInput} value={filters.level} onChange={(event) => updateFilter("level", event.target.value)}><option value="all">All partnership levels</option><option value="national">National Partner</option><option value="county">County Partner</option></select>
            </label>
            <label className="text-sm font-semibold">County
              <select aria-label="County" className={filterInput} value={filters.county} onChange={(event) => updateFilter("county", event.target.value)}><option value="all">All counties</option>{COUNTIES.map((county) => <option key={county} value={county}>{county}</option>)}</select>
              <span className="mt-1 block text-xs font-normal text-muted-foreground">County results include National Partners serving all counties.</span>
            </label>
            <label className="text-sm font-semibold">Area of partnership
              <input className={filterInput} value={filters.area} onChange={(event) => updateFilter("area", event.target.value)} placeholder="For example, training or finance" />
            </label>
            <label className="text-sm font-semibold">Business / organisation type
              <select aria-label="Business / organisation type" className={filterInput} value={filters.organisationType} onChange={(event) => updateFilter("organisationType", event.target.value)}><option value="all">All organisation types</option>{organisationTypes.map((type) => <option key={type} value={type}>{type}</option>)}</select>
            </label>
          </div>
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t pt-4">
            <p className="text-sm text-muted-foreground" aria-live="polite">Showing <strong className="text-primary">{partners.length}</strong> of {data.partners.length} active partners</p>
            {hasFilters ? <Button type="button" variant="outline" size="sm" onClick={() => void navigate({ search: (current) => ({ ...(current.tier ? { tier: current.tier } : {}) }) })}>Clear filters</Button> : null}
          </div>
        </div>
        {data.error ? <p role="alert" className="mt-5 rounded-xl bg-destructive/10 p-4 text-sm text-destructive">{data.error}</p> : null}
        {!data.error && partners.length === 0 ? <div className="mt-6 rounded-2xl border bg-card p-8 text-center"><Building2 className="mx-auto h-9 w-9 text-primary" /><h3 className="mt-3 font-display text-xl font-bold text-primary">{data.partners.length ? "No partners match these filters" : "No approved partners are listed yet"}</h3><p className="mt-2 text-sm text-muted-foreground">{data.partners.length ? "Try clearing a filter or using a different search." : "Approved partnerships will appear here automatically after successful payment and BNAK approval."}</p></div> : null}
        <div className="mt-6 grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          {partners.map((partner) => <article key={partner.id} className="flex h-full flex-col rounded-2xl border bg-card p-5 shadow-sm transition-[border-color,transform] hover:-translate-y-0.5 hover:border-primary/40">
            <div className="flex items-start justify-between gap-3"><span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-secondary text-primary"><Building2 className="h-6 w-6" /></span><span className="rounded-full bg-brand-green/10 px-3 py-1 text-xs font-bold text-brand-green">Approved &amp; active</span></div>
            <h3 className="mt-4 font-display text-xl font-extrabold text-primary">{partner.partner_name}</h3>
            <p className="mt-2 flex items-start gap-2 text-sm font-semibold text-accent"><MapPin className="mt-0.5 h-4 w-4 shrink-0" />{partner.partnership_level === "national" ? "National Partner (All 47 Counties)" : `County Partner (${partner.county ?? "County not provided"})`}</p>
            <dl className="mt-4 grid flex-1 content-start gap-3 border-t pt-4 text-sm">
              <div><dt className="font-semibold text-primary">Business / organisation type</dt><dd className="mt-1 text-muted-foreground">{partner.organisation_type ?? "Not provided"}</dd></div>
              <div><dt className="font-semibold text-primary">Area of partnership</dt><dd className="mt-1 whitespace-pre-wrap leading-6 text-muted-foreground">{partner.area_of_partnership}</dd></div>
            </dl>
          </article>)}
        </div>
      </Section>
      <Section title="Partner KYC & Online Registration">
        <div id="register" className="scroll-mt-24"><PartnerRegistration key={search.tier ?? "none"} initialTier={search.tier} /></div>
      </Section>
      <Section title="News">
        <div className="mt-6 grid gap-4 md:grid-cols-2">
          {NEWS.map((n) => (
            <article key={n.title} className="rounded-2xl border bg-card p-5">
              <p className="text-xs text-muted-foreground">{n.date} · <span className="font-semibold text-accent">{n.tag}</span></p>
              <h3 className="mt-2 font-display text-lg font-bold text-primary">{n.title}</h3>
              <p className="mt-1 text-sm text-muted-foreground">{n.body}</p>
            </article>
          ))}
        </div>
      </Section>
    </>
  );
}
