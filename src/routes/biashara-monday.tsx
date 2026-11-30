import { createFileRoute, Link } from "@tanstack/react-router";
import { queryOptions, useSuspenseQuery } from "@tanstack/react-query";
import { CalendarDays, CheckCircle2 } from "lucide-react";

import { PageHeader, Section } from "@/components/site-parts";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { BIASHARA_MONDAY_FEE, BIASHARA_MONDAY_TAGLINE, BIASHARA_MONDAY_VENUE, MONDAY_TOPICS } from "@/lib/biashara-monday-rules";

const sessionsQuery = queryOptions({
  queryKey: ["biashara-monday-sessions"],
  queryFn: async () => {
    const today = new Date().toISOString().slice(0, 10);
    const { data } = await supabase.from("biashara_monday_sessions").select("id,session_date,topic,summary").gte("session_date", today).order("session_date").limit(8);
    return data ?? [];
  },
});

export const Route = createFileRoute("/biashara-monday")({
  staticData: { sitemap: true },
  loader: ({ context }) => context.queryClient.ensureQueryData(sessionsQuery),
  head: () => ({ meta: [
    { title: "Biashara Monday — Weekly Business Sessions | BNAK" },
    { name: "description", content: "Every Monday, KSh 1,000 per session: business ideas, capital, marketing, pricing, finance, digital business and careers, with downloadable notes." },
    { property: "og:title", content: "Biashara Monday — Your Business. Your Monday. Your Next Move." },
    { property: "og:description", content: "Weekly BNAK business sessions with lesson notes, guides, templates and exercises. Pay with M-Pesa." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  component: BiasharaMondayPage,
});

function BiasharaMondayPage() {
  const { data: sessions } = useSuspenseQuery(sessionsQuery);
  return (
    <>
      <PageHeader eyebrow="Every Monday" title="BIASHARA MONDAY" intro={<>{BIASHARA_MONDAY_TAGLINE} <strong>KSh {BIASHARA_MONDAY_FEE.toLocaleString("en-KE")} per session</strong>, paid by M-Pesa. Venue: <strong>{BIASHARA_MONDAY_VENUE}</strong>.</>} />
      <Section>
        <div className="grid gap-8 lg:grid-cols-2">
          <div>
            <h2 className="text-xl font-bold">What every season covers</h2>
            <p className="mt-1 text-sm text-muted-foreground">A weekly business learning and empowerment programme organized and run by BNAK, held every Monday. Open to everyone — you do not need to be a BNAK member to register or take part.</p>
            <ul className="mt-4 grid gap-2 sm:grid-cols-2">
              {MONDAY_TOPICS.map((t) => <li key={t} className="flex items-center gap-2 text-sm"><CheckCircle2 className="size-4 shrink-0 text-primary" />{t}</li>)}
            </ul>
            <p className="mt-5 text-sm text-muted-foreground">After payment you get the lesson notes, guides, templates and practical exercises for that Monday in your Biashara Monday Library.</p>
            <Button asChild variant="accent" className="mt-6 h-12"><Link to="/member/biashara-monday">Register &amp; pay</Link></Button>
          </div>
          <div>
            <h2 className="text-xl font-bold">Monday sessions</h2>
            <ul className="mt-4 space-y-3">
              {sessions.length === 0 ? <li className="text-sm text-muted-foreground">New sessions will be announced soon.</li> : sessions.map((s) => (
                <li key={s.id}>
                  <Link to="/member/biashara-monday" search={{ session: s.id }} className="flex gap-3 rounded-xl border bg-card p-4 transition hover:border-primary">
                    <CalendarDays className="mt-0.5 size-5 shrink-0 text-primary" />
                    <span><span className="block text-xs font-semibold uppercase text-muted-foreground">Every Monday</span>
                      <span className="block font-semibold">{s.topic}</span><span className="block text-sm text-muted-foreground">{s.summary}</span></span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </Section>
    </>
  );
}
