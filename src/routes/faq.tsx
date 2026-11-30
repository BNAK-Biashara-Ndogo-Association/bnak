import { createFileRoute, Link } from "@tanstack/react-router";

import { PageHeader, Section } from "@/components/site-parts";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Button } from "@/components/ui/button";
import { FAQS } from "@/lib/site-data";

export const Route = createFileRoute("/faq")({
  staticData: { sitemap: true },
  head: () => ({ meta: [
    { title: "BNAK FAQ — Registration, Packages, Payment & Membership" },
    { name: "description", content: "Short answers about BNAK, registration, packages, M-Pesa payment, membership, partnerships, benefits, updating details and contact." },
    { property: "og:title", content: "BNAK FAQ — Registration, Packages, Payment & Membership" },
    { property: "og:description", content: "Short answers about BNAK, registration, packages, M-Pesa payment, membership, partnerships, benefits, updating details and contact." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary_large_image" },
  ] }),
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
