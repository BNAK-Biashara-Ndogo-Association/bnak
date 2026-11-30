import { createFileRoute, Link } from "@tanstack/react-router";
import {
  Accessibility,
  ArrowRight,
  Briefcase,
  GraduationCap,
  Landmark,
  PackageCheck,
  ShoppingBag,
  Sprout,
  Store,
  Users,
  UserRound,
} from "lucide-react";

const PROGRAM_ICONS = { youth: Users, women: UserRound, farm: Sprout, pwd: Accessibility, sme: Briefcase };

/** Prominent landing shortcuts: the two things members come to the site to do. */
const QUICK_SHORTCUTS = [
  {
    to: "/loans",
    label: "Apply for finance",
    body: "Tell us what your business needs and we match you with a partner lender.",
    cta: "Start loan application",
    Icon: Landmark,
    tone: "solid" as const,
  },
  {
    to: "/biashara-monday",
    label: "Weekly training",
    body: "Every Monday: business lessons, notes, guides and templates you can download.",
    cta: "See this week's session",
    Icon: GraduationCap,
    tone: "soft" as const,
  },
];

import { HeroSlider } from "@/components/hero-slider";
import { JoinBand } from "@/components/site-parts";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { EVENTS, PROGRAMS, SERVICES, STATS, STORIES } from "@/lib/site-data";
import { BUY_BNAK_COPY } from "@/lib/buy-bnak-rules";

export const Route = createFileRoute("/")({
  staticData: { sitemap: true },
  head: () => ({
    meta: [
      { title: "BNAK — Biashara Ndogo Association of Kenya | MSME Support" },
      {
        name: "description",
        content:
          "Join BNAK, Kenya's association for small businesses. Get training, loan introductions, markets and KYC registration in all 47 counties from KSh 350.",
      },
      { property: "og:title", content: "BNAK — Biashara Ndogo Association of Kenya | MSME Support" },
      {
        property: "og:description",
        content: "Join BNAK, Kenya's association for small businesses. Get training, loan introductions, markets and KYC registration in all 47 counties from KSh 350.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Home,
});

function Home() {
  return (
    <>
      <HeroSlider />
      <div className="mx-auto max-w-6xl px-5 pt-5">
        <Link to="/join" className="flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-accent px-6 py-3 font-bold text-accent-foreground sm:w-auto sm:inline-flex">Join BNAK <ArrowRight className="h-5 w-5" /></Link>
      </div>

      <section aria-labelledby="quick-actions-heading" className="mx-auto max-w-6xl px-5 pt-8">
        <h2 id="quick-actions-heading" className="font-display text-2xl font-extrabold text-primary md:text-3xl">
          What do you need today?
        </h2>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          {QUICK_SHORTCUTS.map(({ to, label, body, cta, Icon, tone }) => (
            <Link
              key={to}
              to={to}
              className={`group flex min-h-40 flex-col justify-between gap-4 rounded-3xl p-6 transition-transform hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring ${
                tone === "solid" ? "bg-primary text-primary-foreground" : "border-2 border-primary/25 bg-secondary text-primary"
              }`}
            >
              <span className="flex items-center gap-3">
                <span
                  className={`grid h-12 w-12 shrink-0 place-items-center rounded-2xl ${
                    tone === "solid" ? "bg-primary-foreground/15 text-primary-foreground" : "bg-primary text-primary-foreground"
                  }`}
                >
                  <Icon className="h-6 w-6" aria-hidden="true" />
                </span>
                <span className="font-display text-xl font-extrabold leading-tight md:text-2xl">{label}</span>
              </span>
              <span className="text-sm leading-6 opacity-85 md:text-base">{body}</span>
              <span className="inline-flex items-center gap-2 text-sm font-bold uppercase tracking-wide">
                {cta}
                <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" aria-hidden="true" />
              </span>
            </Link>
          ))}
        </div>
      </section>

      <section aria-labelledby="bnak-kazi-heading" className="mx-auto max-w-6xl px-5 pt-8">
        <div className="overflow-hidden rounded-3xl border-2 border-primary/20 bg-card shadow-lg">
          <div className="brand-rule h-2" />
          <div className="grid items-center gap-6 p-6 md:grid-cols-[1fr_auto] md:p-8">
            <div>
              <p className="flex items-center gap-2 text-sm font-extrabold uppercase tracking-[0.16em] text-accent"><Store className="h-5 w-5" /> BNAK KAZI</p>
              <h2 id="bnak-kazi-heading" className="mt-2 font-display text-3xl font-extrabold text-primary md:text-4xl">Local products. Real opportunities. Shared earnings.</h2>
              <p className="mt-3 max-w-3xl text-sm leading-6 text-muted-foreground md:text-base">Browse approved partner products and services. Active BNAK members can join opportunities, share unique referral links and track verified sales and commissions.</p>
            </div>
            <Link to="/kazi" className="inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-primary px-6 py-3 font-bold text-primary-foreground">Explore BNAK KAZI <ArrowRight className="h-5 w-5" /></Link>
          </div>
        </div>
      </section>

      <section className="bg-primary text-primary-foreground">
        <div className="mx-auto grid max-w-6xl grid-cols-2 gap-8 px-5 py-12 md:grid-cols-4">
          {STATS.map((s) => (
            <div key={s.label}>
              <div className="font-display text-3xl font-extrabold md:text-4xl">{s.value}</div>
              <div className="mt-1 text-sm opacity-80">{s.label}</div>
            </div>
          ))}
        </div>
      </section>

      <section className="bg-background px-5 pt-12">
        <div className="mx-auto max-w-6xl overflow-hidden rounded-3xl bg-primary text-primary-foreground">
          <div className="brand-rule h-2" />
          <div className="grid items-center gap-6 p-6 md:grid-cols-[1fr_auto] md:p-9">
            <div>
              <div className="flex items-center gap-2 text-sm font-extrabold uppercase tracking-wide"><ShoppingBag className="h-5 w-5" /> A patriotic local-business movement</div>
              <h2 className="mt-3 font-display text-3xl font-extrabold md:text-4xl">{BUY_BNAK_COPY.title}</h2>
              <p className="mt-3 max-w-3xl leading-7 text-primary-foreground/85">{BUY_BNAK_COPY.message}</p>
            </div>
            <Link to="/buy-bnak" className="inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-background px-6 py-3 font-bold text-primary">Join the movement <ArrowRight className="h-5 w-5" /></Link>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-5 pt-12">
        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-5 rounded-2xl border bg-card p-5 md:p-6">
          <div className="flex min-w-0 items-center gap-4">
            <span className="hidden h-12 w-12 shrink-0 place-items-center rounded-xl bg-secondary text-primary sm:grid"><PackageCheck className="h-6 w-6" /></span>
            <div className="min-w-0">
              <h2 className="font-display text-xl font-extrabold text-primary">Become a BNAK Agent</h2>
              <p className="mt-1 text-sm text-muted-foreground">Apply for parcel services, cash services or both in your community.</p>
            </div>
          </div>
          <Link to="/parcel-agents" className="shrink-0 rounded-full bg-accent px-4 py-3 text-sm font-bold text-accent-foreground sm:px-6">Apply now</Link>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-5 py-12">
        <h2 className="font-display text-3xl font-extrabold text-primary md:text-4xl">Explore BNAK</h2>
        <p className="mt-2 text-muted-foreground">Tap a tab to learn more.</p>
        <Tabs defaultValue="programs" className="mt-6">
          <TabsList className="flex h-auto w-full justify-start gap-1 overflow-x-auto rounded-full bg-secondary p-1">
            {([["programs", "Programs"], ["services", "Services"], ["kazi", "BNAK KAZI"], ["join", "How to join"], ["events", "Events"], ["stories", "Stories"]] as const).map(([v, l]) => (
              <TabsTrigger key={v} value={v} className="shrink-0 rounded-full px-4 py-2 text-sm font-semibold data-[state=active]:bg-primary data-[state=active]:text-primary-foreground">
                {l}
              </TabsTrigger>
            ))}
          </TabsList>

          <TabsContent value="programs" className="mt-6">
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
              {PROGRAMS.map((p) => {
                const Icon = PROGRAM_ICONS[p.icon];
                return (
                  <article key={p.title} className="rounded-2xl border bg-card p-5">
                    <span className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-secondary text-primary"><Icon className="h-5 w-5" /></span>
                    <h3 className="mt-3 font-display text-base font-bold text-primary">{p.title}</h3>
                    <p className="mt-1 text-sm text-muted-foreground">{p.body}</p>
                  </article>
                );
              })}
            </div>
          </TabsContent>

          <TabsContent value="services" className="mt-6">
            <div className="grid gap-3 sm:grid-cols-2">
              {SERVICES.map((s) => (
                <Link key={s.slug} to="/services" search={{ s: s.slug }} className="flex gap-4 rounded-2xl border bg-card p-4 hover:bg-secondary">
                  <img src={s.image} alt="" className="h-20 w-20 shrink-0 rounded-xl object-cover" loading="lazy" />
                  <span className="min-w-0">
                    <span className="block font-display font-bold text-primary">{s.title}</span>
                    <span className="mt-1 line-clamp-2 block text-sm text-muted-foreground">{s.summary}</span>
                  </span>
                </Link>
              ))}
            </div>
          </TabsContent>

          <TabsContent value="kazi" className="mt-6">
            <div className="grid items-center gap-5 rounded-3xl bg-primary p-6 text-primary-foreground md:grid-cols-[1fr_auto] md:p-8">
              <div><Store className="h-8 w-8" /><h3 className="mt-3 font-display text-2xl font-extrabold">Products, services and member referral opportunities</h3><p className="mt-2 max-w-2xl text-sm leading-6 text-primary-foreground/85">Compare approved offers by price, location and commission. Sign in with active BNAK membership to unlock contacts and your own referral links.</p></div>
              <Link to="/kazi" className="inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-accent px-6 py-3 font-bold text-accent-foreground">Open BNAK KAZI <ArrowRight /></Link>
            </div>
          </TabsContent>

          <TabsContent value="join" className="mt-6">
            <ol className="grid gap-3 md:grid-cols-3">
              {([["1", "About You", "Name, phone and ID number"], ["2", "Your Business", "Category, premises and location"], ["3", "Choose Package", "From KSh 350"]] as const).map(([n, t, d]) => (
                <li key={n} className="rounded-2xl border bg-card p-5">
                  <div className="font-display text-3xl font-extrabold text-accent">{n}</div>
                  <h3 className="mt-2 font-display font-bold text-primary">{t}</h3>
                  <p className="text-sm text-muted-foreground">{d}</p>
                </li>
              ))}
            </ol>
            <Link to="/join" className="mt-5 inline-block rounded-full bg-accent px-6 py-3 font-bold text-accent-foreground">JOIN BNAK — 3 minutes</Link>
          </TabsContent>

          <TabsContent value="events" className="mt-6">
            <ul className="grid gap-3">
              {EVENTS.slice(0, 4).map((e) => (
                <li key={e.title} className="flex items-center justify-between gap-4 rounded-xl border bg-card px-5 py-4">
                  <div className="min-w-0">
                    <div className="font-display font-bold text-primary">{e.title}</div>
                    <div className="text-sm text-muted-foreground">{e.label} · {e.county}</div>
                  </div>
                  <Link to="/resources" className="shrink-0 text-sm font-semibold text-accent">Details →</Link>
                </li>
              ))}
            </ul>
          </TabsContent>

          <TabsContent value="stories" className="mt-6">
            <div className="grid gap-3 md:grid-cols-3">
              {STORIES.map((story) => (
                <figure key={story.name} className="rounded-2xl border bg-card p-5">
                  <blockquote className="text-sm">"{story.quote}"</blockquote>
                  <figcaption className="mt-3 text-sm font-semibold text-primary">{story.name}<span className="block text-xs font-normal text-muted-foreground">{story.detail}</span></figcaption>
                </figure>
              ))}
            </div>
          </TabsContent>
        </Tabs>
      </section>

      <div className="pt-16">
        <JoinBand />
      </div>
    </>
  );
}
