import { useServerFn } from "@tanstack/react-start";
import { Banknote, ClipboardCheck, PackageCheck } from "lucide-react";

import { SimpleForm } from "@/components/simple-form";
import { PageHeader, Section } from "@/components/site-parts";
import { validateWith } from "@/lib/form-rules";
import { parcelAgentSchema, PARCEL_PREMISES_TYPES } from "@/lib/parcel-agent-rules";
import { submitParcelAgentApplication } from "@/lib/parcel-agent.functions";
import { COUNTIES } from "@/lib/site-data";

const OPTIONS = [
  { Icon: PackageCheck, title: "Parcel services", body: "Parcel pickup, delivery or both." },
  { Icon: Banknote, title: "Cash services", body: "Cash-in, cash-out or both, subject to provider authorization." },
  { Icon: ClipboardCheck, title: "Both services", body: "Apply for parcel and cash services together." },
] as const;

export function AgentRegistration() {
  const send = useServerFn(submitParcelAgentApplication);
  return <>
    <PageHeader eyebrow="BNAK agent network" title="Become a BNAK Agent" intro="Apply as an individual or small business for parcel services, cash services or both." />
    <Section>
      <div className="grid gap-3 md:grid-cols-3">
        {OPTIONS.map(({ Icon, title, body }) => <article key={title} className="rounded-2xl border bg-card p-5">
          <span className="grid h-11 w-11 place-items-center rounded-xl bg-secondary text-primary"><Icon className="h-5 w-5" /></span>
          <h2 className="mt-3 font-display text-lg font-bold text-primary">{title}</h2>
          <p className="mt-1 text-sm text-muted-foreground">{body}</p>
        </article>)}
      </div>
      <div className="mt-10 max-w-3xl">
        <h2 className="font-display text-2xl font-extrabold text-primary">Your application</h2>
        <p className="mb-5 mt-2 text-sm text-muted-foreground">Fields marked * are required. Approval does not activate cash services; provider authorization is required.</p>
        <SimpleForm submitLabel="Submit agent application" successTitle="Application received"
          successBody="Your application is awaiting administrator review. BNAK will contact you after review. Cash services remain inactive until the provider authorizes them."
          validate={(values) => validateWith(parcelAgentSchema, values)} submit={(values) => send({ data: values })}
          fields={[
            { name: "serviceCategory", label: "Services you want to offer *", type: "select", full: true, options: [{ value: "parcel", label: "Parcel services" }, { value: "cash", label: "Cash services" }, { value: "both", label: "Both — Parcel and Cash services" }] },
            { name: "serviceType", label: "Parcel services *", type: "select", showWhen: (values) => ["parcel", "both"].includes(values["serviceCategory"] ?? ""), options: [{ value: "pickup", label: "Parcel pickup" }, { value: "delivery", label: "Parcel delivery" }, { value: "both", label: "Both — Pickup and Delivery" }] },
            { name: "cashServiceType", label: "Cash services *", type: "select", showWhen: (values) => ["cash", "both"].includes(values["serviceCategory"] ?? ""), options: [{ value: "cash_in", label: "Cash-in" }, { value: "cash_out", label: "Cash-out" }, { value: "both", label: "Both — Cash-in and Cash-out" }] },
            { name: "fullName", label: "Full name *" },
            { name: "phone", label: "Phone number *", type: "tel", placeholder: "0712 345 678" },
            { name: "businessName", label: "Business name (optional)" },
            { name: "email", label: "Email (optional)", type: "email" },
            { name: "county", label: "County *", type: "select", options: COUNTIES },
            { name: "constituency", label: "Constituency *" },
            { name: "ward", label: "Ward *" },
            { name: "location", label: "Estate / Market / Village *" },
            { name: "operatingHours", label: "Operating hours *", placeholder: "e.g. Mon–Sat, 8:00 AM–6:00 PM" },
            { name: "premisesType", label: "Type of business or premises (optional)", type: "select", options: PARCEL_PREMISES_TYPES },
          ]} />
      </div>
    </Section>
  </>;
}