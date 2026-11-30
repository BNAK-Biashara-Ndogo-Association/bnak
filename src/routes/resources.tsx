import { createFileRoute, Link } from "@tanstack/react-router";
import { Clock, MapPin, Users } from "lucide-react";

import { JoinBand, PageHeader, Section } from "@/components/site-parts";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { EVENTS, FAQS, GUIDES } from "@/lib/site-data";
import { queryOptions, useSuspenseQuery } from "@tanstack/react-query";
import { getEventFees, getEventLocations } from "@/lib/events.functions";
import { BIASHARA_MONDAY_FEE, BIASHARA_MONDAY_TAGLINE, BIASHARA_MONDAY_VENUE, MONDAY_TOPICS } from "@/lib/biashara-monday-rules";
import { Button } from "@/components/ui/button";
import { EventRegistration } from "@/components/event-registration";

const eventFeesQuery = queryOptions({ queryKey: ["event-fees"], queryFn: () => getEventFees() });
const eventLocationsQuery = queryOptions({ queryKey: ["event-locations"], queryFn: () => getEventLocations() });

export const Route = createFileRoute("/resources")({
  staticData: { sitemap: true },
  loader: ({ context }) => Promise.all([context.queryClient.ensureQueryData(eventFeesQuery), context.queryClient.ensureQueryData(eventLocationsQuery)]),
  head: () => ({
    meta: [
      { title: "BNAK Resources — Guides & Training for Kenyan MSMEs" },
      {
        name: "description",
        content:
          "Free guides, training sessions and answers to common questions for Kenyan small businesses, traders and SMEs from BNAK.",
      },
      { property: "og:title", content: "BNAK Resources — Guides & Training for Kenyan MSMEs" },
      {
        property: "og:description",
        content: "Free guides, training sessions and answers to common questions for Kenyan small businesses, traders and SMEs from BNAK.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Resources,
});

function Resources() {
  const { data: fees } = useSuspenseQuery(eventFeesQuery);
  const { data: locations } = useSuspenseQuery(eventLocationsQuery);
  return (
    <>
      <PageHeader
        eyebrow="Resources"
        title="Trainings, guides and straight answers."
        intro="Members and non-members are welcome. Fees are set separately for each event."
      />

      <Section
        title="Upcoming trainings and events"
        kicker="Seats are first come, first served. Bring your records if you have them."
      >
        <ul className="mt-8 grid gap-4 md:grid-cols-2">
          <li className="rounded-2xl border-2 border-primary bg-card p-6 md:col-span-2">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h3 className="font-display text-lg font-bold text-primary">BIASHARA MONDAY</h3>
                <p className="mt-1 text-sm text-muted-foreground">{BIASHARA_MONDAY_TAGLINE}</p>
              </div>
              <span className="shrink-0 rounded-full bg-secondary px-3 py-1 text-xs font-bold text-primary">Every Monday</span>
            </div>
            <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-sm text-muted-foreground">
              <span className="inline-flex items-center gap-1.5"><MapPin className="h-4 w-4 text-accent" /> {BIASHARA_MONDAY_VENUE}</span>
              <span className="inline-flex items-center gap-1.5"><Clock className="h-4 w-4 text-accent" /> KSh {BIASHARA_MONDAY_FEE.toLocaleString("en-KE")} per session</span>
            </div>
            <p className="mt-4 text-sm font-semibold">Repeat event: every season covers all of these topics</p>
            <ul className="mt-2 flex flex-wrap gap-2">
              {MONDAY_TOPICS.map((t) => <li key={t} className="rounded-full bg-secondary px-3 py-1 text-xs font-medium text-primary">{t}</li>)}
            </ul>
            <p className="mt-3 text-sm text-muted-foreground">A weekly business learning and empowerment programme organized and run by BNAK every Monday. Open to everyone — no BNAK membership needed.</p>
            <Button asChild variant="accent" className="mt-4 h-11"><Link to="/member/biashara-monday">Register now</Link></Button>
            <Button asChild variant="outline" className="mt-4 ml-2 h-11"><Link to="/biashara-monday">View details</Link></Button>
          </li>
          {EVENTS.map((e) => {
            const location = locations.find((l) => l.event_key === e.date)?.location;
            return (
            <li key={e.title} className="rounded-2xl border bg-card p-6">
              <div className="flex items-start justify-between gap-4">
                <h3 className="font-display text-lg font-bold text-primary">{e.title}</h3>
                <span className="shrink-0 rounded-full bg-secondary px-3 py-1 text-xs font-bold text-primary">Continuous</span>
              </div>
              <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-sm text-muted-foreground">
                {location ? <span className="inline-flex items-center gap-1.5"><MapPin className="h-4 w-4 text-accent" /> {location}</span> : null}
                <span className="inline-flex items-center gap-1.5">
                  <Users className="h-4 w-4 text-accent" /> {e.seats} seats per session
                </span>
              </div>
              <EventRegistration eventKey={e.date} eventTitle={e.title} fees={fees.find((fee) => fee.event_key === e.date)} />
            </li>
            );
          })}
        </ul>
      </Section>

      <section className="bg-secondary">
        <Section
          title="Short guides"
          kicker="Read them here — no sign-up, no download. Ask us for the full workbook if you want the exercises."
        >
          <Accordion type="single" collapsible className="mt-8 grid gap-3">
            {GUIDES.map((g, i) => (
              <AccordionItem key={g.title} value={`guide-${i}`} className="rounded-xl border bg-card px-5">
                <AccordionTrigger className="text-left font-semibold text-primary hover:no-underline">
                  <span className="flex flex-wrap items-baseline gap-3">
                    {g.title}
                    <span className="text-xs font-normal text-muted-foreground">{g.minutes} min read</span>
                  </span>
                </AccordionTrigger>
                <AccordionContent className="text-sm text-muted-foreground">
                  {g.body}
                  <Link
                    to="/contact"
                    search={{ subject: `Request the full workbook: ${g.title}` }}
                    className="mt-3 inline-block font-semibold text-accent hover:underline"
                  >
                    Ask for the full workbook →
                  </Link>
                </AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
        </Section>
      </section>

      <Section title="Questions members ask us">
        <Accordion type="single" collapsible className="mt-8 grid gap-3">
          {FAQS.map((f, i) => (
            <AccordionItem key={f.q} value={`faq-${i}`} className="rounded-xl border bg-card px-5">
              <AccordionTrigger className="text-left font-semibold text-primary hover:no-underline">
                {f.q}
              </AccordionTrigger>
              <AccordionContent className="text-sm text-muted-foreground">{f.a}</AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>
      </Section>

      <div className="pt-8">
        <JoinBand
          title="Want these sent to you first?"
          body="Members get training dates and guide updates by SMS before we post them here."
        />
      </div>
    </>
  );
}
