import { createFileRoute } from "@tanstack/react-router";

import { PageHeader, Section } from "@/components/site-parts";
import { SITE, TIMELINE, VALUES } from "@/lib/site-data";

export const Route = createFileRoute("/about")({
  staticData: { sitemap: true },
  head: () => ({
    meta: [
      { title: "About BNAK — Kenya's Small Business Association" },
      {
        name: "description",
        content:
          "Learn how the Biashara Ndogo Association of Kenya supports MSMEs, traders and SMEs county by county with training, finance and market access.",
      },
      { property: "og:title", content: "About BNAK — Kenya's Small Business Association" },
      {
        property: "og:description",
        content: "Learn how the Biashara Ndogo Association of Kenya supports MSMEs, traders and SMEs county by county with training, finance and market access.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: About,
});

function About() {
  return (
    <>
      <PageHeader
        eyebrow={`Founded ${SITE.founded}`}
        title="We started with nine traders and one shared notebook."
        intro="BNAK is a member association, not a consultancy. Traders set the priorities, and the programmes exist because members asked for them."
      />

      <Section title="Our mission" kicker="What we are actually trying to change.">
        <div className="mt-8 rounded-2xl border bg-card p-7">
          <p className="text-lg leading-relaxed">
            Small businesses are most of Kenya's jobs and most of its output, yet they are the last to be
            served — by lenders, by counties and by suppliers. Our mission is to close that gap: to make the
            skills, the finance and the buyers that bigger firms take for granted reachable for a trader with
            one stall and a phone.
          </p>
          <p className="mt-4 text-lg leading-relaxed">
            We do it by organising. A trader alone is a borrower with no records. A ward of traders with a
            savings circle, a shared notebook of buyers and one person who knows the county office — that is
            negotiating power.
          </p>
        </div>
      </Section>

      <section className="bg-secondary">
        <Section title="How we got here">
          <ol className="mt-10 grid gap-5">
            {TIMELINE.map((t) => (
              <li key={t.year} className="grid gap-3 rounded-xl border bg-card p-5 md:grid-cols-[110px_1fr]">
                <div className="font-display text-2xl font-extrabold text-accent">{t.year}</div>
                <p className="text-muted-foreground">{t.body}</p>
              </li>
            ))}
          </ol>
        </Section>
      </section>

      <Section title="What we hold to" kicker="Four commitments members can hold us to.">
        <div className="mt-10 grid gap-5 md:grid-cols-2">
          {VALUES.map((v) => (
            <div key={v.title} className="rounded-2xl border bg-card p-6">
              <h3 className="font-display text-lg font-bold text-primary">{v.title}</h3>
              <p className="mt-2 text-sm text-muted-foreground">{v.body}</p>
            </div>
          ))}
        </div>
      </Section>

    </>
  );
}
