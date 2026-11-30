import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, HeartHandshake, QrCode, ShoppingBag } from "lucide-react";

import { PageHeader } from "@/components/site-parts";
import { Button } from "@/components/ui/button";
import { BUY_BNAK_COPY } from "@/lib/buy-bnak-rules";

export const Route = createFileRoute("/buy-bnak/")({
  staticData: { sitemap: true },
  head: () => ({ meta: [
    { title: "Buy BNAK — Support Local Kenyan Businesses" },
    { name: "description", content: "Join the Buy BNAK movement: buy from Kenyan small businesses, strengthen local jobs and grow Kenya together. Make buying local a habit." },
    { property: "og:title", content: "Buy BNAK — Support Local Kenyan Businesses" },
    { property: "og:description", content: "Join the Buy BNAK movement: buy from Kenyan small businesses, strengthen local jobs and grow Kenya together. Make buying local a habit." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary_large_image" },
  ] }),
  component: BuyBnakCampaign,
});

function BuyBnakCampaign() {
  return <>
    <PageHeader eyebrow="A patriotic local-business movement" title={BUY_BNAK_COPY.title} intro="Members and non-members are welcome. Every purchase from a Kenyan small business helps another household, creates work and strengthens our communities." />
    <section className="mx-auto max-w-5xl px-5 py-10">
      <div className="overflow-hidden rounded-3xl border bg-card">
        <div className="brand-rule h-2" />
        <div className="p-6 md:p-10">
          <div className="text-center md:text-left">
            <p className="font-display text-2xl font-extrabold text-primary">{BUY_BNAK_COPY.duty}</p>
            <p className="mt-3 font-display text-xl font-bold text-accent">{BUY_BNAK_COPY.together}</p>
            <p className="mt-5 leading-7 text-muted-foreground">{BUY_BNAK_COPY.message}</p>
          </div>
        </div>
      </div>

      <div className="mt-6 grid gap-4 md:grid-cols-3">
        {[
          { Icon: ShoppingBag, title: "Buy local", body: "Choose a nearby trader, maker, farmer or small-business service whenever you can." },
          { Icon: HeartHandshake, title: "Grow together", body: "Recommend local businesses and help their posters reach more Kenyan customers." },
          { Icon: QrCode, title: "Scan and support", body: "A member’s QR code opens their individual campaign profile, never a public directory." },
        ].map(({ Icon, title, body }) => <article key={title} className="rounded-2xl border bg-card p-5">
          <Icon className="h-7 w-7 text-primary" />
          <h2 className="mt-3 font-display text-xl font-bold text-primary">{title}</h2>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">{body}</p>
        </article>)}
      </div>

      <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:justify-center">
        <Button asChild size="lg" className="h-13 rounded-full px-7"><Link to="/member/buy-bnak">Generate My Poster <ArrowRight /></Link></Button>
        <Button asChild variant="outline" size="lg" className="h-13 rounded-full px-7"><Link to="/join">Join BNAK</Link></Button>
      </div>
      <p className="mt-4 text-center text-sm text-muted-foreground">Already registered? Sign in to generate your personalized A4 poster, window sticker and shareable image automatically.</p>
    </section>
  </>;
}
