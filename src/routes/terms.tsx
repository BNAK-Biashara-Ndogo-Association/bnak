import { createFileRoute } from "@tanstack/react-router";

import { PageHeader, Section } from "@/components/site-parts";
import { SITE } from "@/lib/site-data";

export const Route = createFileRoute("/terms")({
  staticData: { sitemap: true },
  head: () => ({ meta: [
    { title: "BNAK Platform Terms & Conditions" },
    { name: "description", content: "The standard terms for using BNAK membership, registration, payments, events, BNAK KAZI and all other platform services." },
    { property: "og:title", content: "BNAK Platform Terms & Conditions" },
    { property: "og:description", content: "One set of terms covering BNAK membership, payments, events and BNAK KAZI." },
  ] }),
  component: Terms,
});

const SECTIONS: { title: string; points: string[] }[] = [
  { title: "1. About these terms", points: [
    "These Terms & Conditions apply to every service on the Biashara Ndogo Association of Kenya (BNAK) platform: accounts, membership and KYC, EAC services, loans, agents, partnerships, events, Biashara Monday and BNAK KAZI.",
    "By creating an account, registering, paying or using any BNAK service, you agree to these terms. If you do not agree, please do not use the platform.",
  ] },
  { title: "2. Accounts and accurate information", points: [
    "You must give true, complete and current information, including when registering someone else with their consent.",
    "Keep your login details private. You are responsible for activity on your account.",
    "Verified full names and identity numbers are locked after verification. Business and contact details may be updated.",
  ] },
  { title: "3. Membership and fees", points: [
    "Membership runs for 12 months from a confirmed payment and must be renewed yearly to stay active.",
    "Membership, KYC verification, partnership, subscription and event fees are non-refundable once paid, unless BNAK cancels the service.",
    "Expired memberships lose access to member benefits, downloads and BNAK KAZI participation until renewed.",
  ] },
  { title: "4. Payments", points: [
    "Payments are made through M-Pesa. A service is confirmed only after BNAK receives a verified M-Pesa receipt.",
    "Never share your M-Pesa PIN. BNAK will never ask for it.",
  ] },
  { title: "5. Events and training", points: [
    "Events may be physical or online. Members and non-members may register unless an event says otherwise.",
    "BNAK may change an event's date, venue or format and will inform registered attendees.",
    "Attendees may be photographed or recorded at events for BNAK communication.",
  ] },
  { title: "6. BNAK KAZI marketplace", points: [
    "Only approved, paid County and National Partners may post listings, up to five listings each. BNAK approves listings and key changes before they go live.",
    "Partners are solely responsible for their goods, services, prices, stock, delivery, commission offers, sales verification and commission payments.",
    "Only registered, active BNAK members may view partner contacts and commissions, chat with partners or join opportunities.",
    "Commissions are earned only on sales verified by the partner under the terms shown on the listing. BNAK records referrals but does not guarantee sales or commission payments.",
    "Listing edits and approvals are recorded. BNAK may suspend any listing or account that is misleading, unlawful or unfair.",
  ] },
  { title: "7. Acceptable use", points: [
    "Do not post false, offensive or unlawful content, misuse other people's information, or attempt to interfere with the platform.",
    "BNAK may suspend or close accounts that break these terms.",
  ] },
  { title: "8. Privacy and communication", points: [
    "BNAK processes personal data in line with the Kenya Data Protection Act, 2019, only to deliver and improve its services.",
    "We send programme and event updates only where you agree. You can opt out at any time.",
  ] },
  { title: "9. Liability", points: [
    "BNAK facilitates access to markets, finance, training and partners but is not a party to agreements between members, partners or lenders.",
    "BNAK is not liable for losses arising from third-party goods, services or decisions.",
  ] },
  { title: "10. Changes and contact", points: [
    "BNAK may update these terms. Continued use after an update means you accept the new terms.",
  ] },
];

function Terms() {
  return <>
    <PageHeader eyebrow="Legal" title="BNAK Platform Terms & Conditions" intro="One standard set of terms for all BNAK platform services, BNAK KAZI and events." />
    <Section>
      <div className="mx-auto grid max-w-3xl gap-8">
        {SECTIONS.map((section) => <section key={section.title}>
          <h2 className="font-display text-xl font-bold text-primary">{section.title}</h2>
          <ul className="mt-3 grid list-disc gap-2 pl-5 text-sm text-muted-foreground">
            {section.points.map((point) => <li key={point}>{point}</li>)}
          </ul>
        </section>)}
        <p className="text-sm text-muted-foreground">Questions about these terms: <a className="font-semibold text-primary underline" href={`mailto:${SITE.email}`}>{SITE.email}</a> or {SITE.phone}.</p>
      </div>
    </Section>
  </>;
}
