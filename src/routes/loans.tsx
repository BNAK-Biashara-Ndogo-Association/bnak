import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { CheckCircle2, FileText } from "lucide-react";

import { PageHeader, Section } from "@/components/site-parts";
import { SimpleForm } from "@/components/simple-form";
import { loanSchema, validateWith } from "@/lib/form-rules";
import { COUNTIES } from "@/lib/site-data";
import { submitLoanApplication } from "@/lib/site-forms.functions";

export const Route = createFileRoute("/loans")({
  staticData: { sitemap: true },
  head: () => ({ meta: [
    { title: "Small Business Loan Application Kenya | BNAK" },
    { name: "description", content: "BNAK members apply online for business loans matched with partner SACCOs and banks. Simple, secure application with a reference number." },
    { property: "og:title", content: "Small Business Loan Application Kenya | BNAK" },
    { property: "og:description", content: "BNAK members apply online for business loans matched with partner SACCOs and banks. Simple, secure application with a reference number." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary_large_image" },
  ] }),
  component: Loans,
});

function Loans() {
  const send = useServerFn(submitLoanApplication);
  return (
    <>
      <PageHeader eyebrow="Mikopo" title="Online loan application" intro="Fill in your details. We review and match you with a partner lender within days." />
      <EligibilityGuide />
      <Section>
        <Link to="/member/loan-readiness" className="mb-6 flex items-center justify-between gap-3 rounded-xl border-2 border-primary/30 bg-secondary p-4 font-semibold text-primary">Not sure you are ready? Get your free AI loan readiness checklist →</Link>
        <SimpleForm
          submitLabel="Submit loan application"
          successTitle="Loan application received"
          successBody="A finance officer will call you within three working days."
          validate={(v) => validateWith(loanSchema, v)}
          submit={(v) => send({ data: v })}
          fields={[
            { name: "fullName", label: "Full name *" },
            { name: "memberNumber", label: "Member number (e.g. 500123)" },
            { name: "idNumber", label: "National ID number *" },
            { name: "phone", label: "Phone *", type: "tel" },
            { name: "county", label: "County *", type: "select", options: COUNTIES },
            { name: "businessName", label: "Business name *" },
            { name: "monthlySales", label: "Monthly sales (KSh) *", type: "number" },
            { name: "amount", label: "Loan amount (KSh) *", type: "number" },
            { name: "months", label: "Repayment (months) *", type: "select", options: ["1", "3", "6", "12", "18", "24", "36"] },
            { name: "purpose", label: "What is the loan for? *", type: "textarea" },
          ]}
        />
      </Section>
    </>
  );
}

const ELIGIBLE_IF = [
  "You are a BNAK member with a member number — or you are ready to join first",
  "Your business has been running for at least 3 months",
  "You have a National ID and a phone number that can receive calls",
  "You know your average monthly sales, even from a simple record",
  "The loan is for the business: stock, equipment, expansion or working capital",
];

const HAVE_READY = [
  "Member number (e.g. 500123)",
  "National ID number",
  "Business name and county",
  "Average monthly sales in KSh",
  "Amount needed and repayment months (1–36)",
  "A short note on what the money will be used for",
];

function EligibilityGuide() {
  return (
    <section className="mx-auto max-w-6xl px-5 py-10">
      <div className="rounded-2xl border bg-card p-6 md:p-8">
        <h2 className="font-display text-2xl font-extrabold text-primary">Before you apply</h2>
        <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
          Two quick checks. If both look right, the form below takes about 3 minutes.
        </p>
        <div className="mt-6 grid gap-6 md:grid-cols-2">
          <div className="rounded-xl border bg-secondary p-5">
            <h3 className="flex items-center gap-2 text-sm font-bold uppercase tracking-wide text-primary">
              <CheckCircle2 className="size-4 shrink-0 text-primary" aria-hidden="true" />
              You can apply if
            </h3>
            <ul className="mt-3 space-y-2">
              {ELIGIBLE_IF.map((item) => (
                <li key={item} className="flex items-start gap-2 text-sm text-foreground">
                  <span className="mt-2 size-1.5 shrink-0 rounded-full bg-accent" aria-hidden="true" />
                  {item}
                </li>
              ))}
            </ul>
          </div>
          <div className="rounded-xl border bg-secondary p-5">
            <h3 className="flex items-center gap-2 text-sm font-bold uppercase tracking-wide text-primary">
              <FileText className="size-4 shrink-0 text-primary" aria-hidden="true" />
              Have these ready
            </h3>
            <ul className="mt-3 space-y-2">
              {HAVE_READY.map((item) => (
                <li key={item} className="flex items-start gap-2 text-sm text-foreground">
                  <span className="mt-2 size-1.5 shrink-0 rounded-full bg-primary" aria-hidden="true" />
                  {item}
                </li>
              ))}
            </ul>
          </div>
        </div>
        <p className="mt-5 text-sm text-muted-foreground">
          Not a member yet?{" "}
          <Link to="/join" className="font-semibold text-primary underline underline-offset-4">Join BNAK first</Link>{" "}
          — the KYC fee is KSh 350 and you get a member number.
        </p>
      </div>
    </section>
  );
}
