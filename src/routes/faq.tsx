import { pageSeo } from "@/lib/seo";
import { createFileRoute, Link } from "@tanstack/react-router";

import { PageHeader, Section } from "@/components/site-parts";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Button } from "@/components/ui/button";
import { FAQS } from "@/lib/site-data";

export const Route = createFileRoute("/faq")({
  staticData: { sitemap: true },
  head: () => pageSeo({
    path: "/faq",
    title: "BNAK Membership FAQ | Packages, Registration & M-Pesa",
    description: "Find answers about BNAK membership packages, registration, KYC, M-Pesa payments, partnerships and member benefits in Kenya.",
  }),
  component: Faq,
});

function Faq() {
  return <>
    <PageHeader eyebrow="FAQ" title="Questions & answers" intro="Quick answers about joining, paying and being a BNAK member." />
    <Section>
      <Accordion type="single" collapsible className="mx-auto grid max-w-3xl gap-3">
        {FAQS.map((f, i) => <AccordionItem key={f.q} value={`faq-${i}`} className="rounded-xl border bg-card px-5">
          <AccordionTrigger className="text-left font-semibold text-primary hover:no-underline">{f.q}</AccordionTrigger>
          <AccordionContent className="text-sm text-muted-foreground">{f.a}</AccordionContent>
        </AccordionItem>)}
      </Accordion>
      <div className="mx-auto mt-6 max-w-3xl"><Button asChild size="lg" className="h-12"><Link to="/join">Join BNAK</Link></Button></div>
    </Section>
  </>;
}
