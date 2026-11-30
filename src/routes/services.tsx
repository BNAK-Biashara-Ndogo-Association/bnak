import { createFileRoute, Link } from "@tanstack/react-router";
import { Check } from "lucide-react";

import { JoinBand, PageHeader, Section } from "@/components/site-parts";
import { JOIN_MEMBERSHIP_TIERS as MEMBERSHIP_TIERS, SERVICES } from "@/lib/site-data";

export const Route = createFileRoute("/services")({
  staticData: { sitemap: true },
  validateSearch: (search: Record<string, unknown>): { s?: string } => {
    const s = typeof search["s"] === "string" ? search["s"] : undefined;
    return s ? { s } : {};
  },
  head: () => ({
    meta: [
      { title: "BNAK Services — Training, Finance & Markets for MSMEs" },
      {
        name: "description",
        content:
          "Explore BNAK programmes for Kenyan small businesses: training, loan introductions, trade fairs, compliance help and membership packages.",
      },
      { property: "og:title", content: "BNAK Services — Training, Finance & Markets for MSMEs" },
      {
        property: "og:description",
        content: "Explore BNAK programmes for Kenyan small businesses: training, loan introductions, trade fairs, compliance help and membership packages.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Services,
});

function Services() {
  return (
    <>
      <PageHeader
        eyebrow="Programmes"
        title="Four things we do, and exactly what you get."
        intro="Every programme is free or low-cost for members. Nothing here is a lead-in to a paid service — the costs below are the whole cost."
      />

      <div className="grid gap-px bg-border">
        {SERVICES.map((s, i) => (
          <section
            key={s.slug}
            id={s.slug}
            className="scroll-mt-28 bg-background"
          >
            <div
              className={`mx-auto grid max-w-6xl items-center gap-10 px-5 py-14 md:grid-cols-2 ${
                i % 2 === 1 ? "md:[&>div:first-child]:order-2" : ""
              }`}
            >
              <div>
                <div className="font-display text-4xl font-extrabold text-accent">0{i + 1}</div>
                <h2 className="mt-2 font-display text-3xl font-extrabold text-primary">{s.title}</h2>
                <p className="mt-3 text-muted-foreground">{s.summary}</p>

                <ul className="mt-6 grid gap-2.5">
                  {s.includes.map((item) => (
                    <li key={item} className="flex gap-2.5 text-sm">
                      <Check className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>

                <div className="mt-6 grid gap-2 rounded-xl border bg-secondary p-4 text-sm">
                  <div>
                    <span className="font-semibold text-primary">Who it's for: </span>
                    <span className="text-muted-foreground">{s.who}</span>
                  </div>
                  <div>
                    <span className="font-semibold text-primary">What it costs: </span>
                    <span className="text-muted-foreground">{s.cost}</span>
                  </div>
                </div>

                <Link
                  to="/join"
                  className="mt-6 inline-block rounded-full bg-accent px-5 py-2.5 text-sm font-semibold text-accent-foreground transition-transform hover:-translate-y-0.5"
                >
                  Join to get this
                </Link>
              </div>

              <img
                src={s.image}
                alt={`${s.title} in Kenya`}
                className="aspect-[4/3] w-full rounded-2xl object-cover shadow-lg"
                loading="lazy"
              />
            </div>
          </section>
        ))}
      </div>

      <section className="bg-secondary">
        <Section
          title="Membership tiers"
          kicker="Pick the one that matches what you run today. You can move up later."
        >
          <div className="mt-10 grid gap-5 md:grid-cols-2 lg:grid-cols-4">
            {MEMBERSHIP_TIERS.map((tier) => (
              <div key={tier.id} className="flex flex-col rounded-2xl border bg-card p-6">
                <h3 className="font-display text-lg font-bold text-primary">{tier.name}</h3>
                <div className="mt-1 font-display text-2xl font-extrabold text-accent">{tier.price}</div>
                <p className="mt-2 text-xs text-muted-foreground">{tier.note}</p>
                <ul className="mb-6 mt-4 grid gap-2 text-sm">
                  {tier.perks.map((p) => (
                    <li key={p} className="flex gap-2">
                      <Check className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                      <span>{p}</span>
                    </li>
                  ))}
                </ul>
                <Link
                  to="/join"
                  search={{ tier: tier.id }}
                  className="mt-auto inline-flex min-h-12 items-center justify-center rounded-full bg-accent px-4 py-3 text-center text-sm font-bold text-accent-foreground"
                >
                  Register — {tier.name}
                </Link>
              </div>
            ))}
          </div>
        </Section>
      </section>

      <div className="pt-16">
        <JoinBand
          title="Not sure which programme you need?"
          body="Tell us what your business is stuck on. A county officer will point you at the right one — or tell you we can't help."
        />
      </div>
    </>
  );
}
