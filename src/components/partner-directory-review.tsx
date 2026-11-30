import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Check, Loader2 } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import type { Tables } from "@/integrations/supabase/types";
import { updatePartnerDirectory } from "@/lib/operations.functions";
import { PARTNERSHIP_STATUSES } from "@/lib/operations-rules";
import { partnerTierName } from "@/lib/partner-rules";

type PartnershipStatus = (typeof PARTNERSHIP_STATUSES)[number];
const inputClass = "mt-1.5 min-h-11 w-full rounded-lg border bg-background px-3 py-2.5 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-ring/40";
const label = (status: string) => status.replaceAll("_", " ").replace(/\b\w/g, (letter) => letter.toUpperCase());

export function PartnerDirectoryReview({ application, onSaved }: { application: Tables<"partner_applications">; onSaved: () => Promise<void> }) {
  const [status, setStatus] = useState<PartnershipStatus>(PARTNERSHIP_STATUSES.includes(application.partnership_status as PartnershipStatus) ? application.partnership_status as PartnershipStatus : "pending");
  const [expiry, setExpiry] = useState(application.partnership_expires_at?.slice(0, 10) ?? "");
  const [notes, setNotes] = useState(application.partnership_review_notes ?? "");
  const [busy, setBusy] = useState(false);
  const save = useServerFn(updatePartnerDirectory);

  async function submit() {
    if (busy) return;
    setBusy(true);
    try {
      const expiresAt = expiry ? new Date(`${expiry}T23:59:59+03:00`).toISOString() : "";
      const result = await save({ data: { id: application.id, status, expiresAt, adminNotes: notes } });
      if (!result.ok) { toast.error(result.error); return; }
      toast.success(status === "approved" ? "Partner approval saved. Paid, unexpired partners now appear publicly." : "Partnership status saved. The public directory has been updated.");
      await onSaved();
    } catch {
      toast.error("The partnership status could not be saved.");
    } finally {
      setBusy(false);
    }
  }

  return <article className="rounded-2xl border bg-card p-5">
    <div className="flex flex-wrap items-start justify-between gap-3"><div><h3 className="font-display text-xl font-bold text-primary">{application.company_name}</h3><p className="mt-1 text-xs text-muted-foreground">{application.reference} · {partnerTierName(application.tier)}{application.county ? ` · ${application.county}` : " · All 47 counties"}</p></div><span className="rounded-full bg-secondary px-3 py-1 text-xs font-bold capitalize text-primary">{label(application.partnership_status)}</span></div>
    <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2 lg:grid-cols-4">
      <div><dt className="font-semibold">Payment</dt><dd className="mt-1 capitalize text-muted-foreground">{application.payment_status}{application.payment_reference ? ` · ${application.payment_reference}` : ""}</dd></div>
      <div><dt className="font-semibold">Organisation type</dt><dd className="mt-1 text-muted-foreground">{application.organisation_type ?? "Not provided"}</dd></div>
      <div><dt className="font-semibold">Contact</dt><dd className="mt-1 text-muted-foreground">{application.contact_person} · {application.phone}</dd></div>
      <div><dt className="font-semibold">Expiry</dt><dd className="mt-1 text-muted-foreground">{application.partnership_expires_at ? new Intl.DateTimeFormat("en-KE", { dateStyle: "medium" }).format(new Date(application.partnership_expires_at)) : "No expiry set"}</dd></div>
    </dl>
    <p className="mt-4 text-sm"><strong>Area of partnership:</strong> <span className="text-muted-foreground">{application.partnership_areas.join(" · ")}</span></p>
    <div className="mt-5 grid gap-4 border-t pt-5 sm:grid-cols-2">
      <label className="text-sm font-semibold">Directory status<select className={inputClass} value={status} onChange={(event) => setStatus(event.target.value as PartnershipStatus)}>{PARTNERSHIP_STATUSES.map((value) => <option key={value} value={value}>{label(value)}</option>)}</select></label>
      <label className="text-sm font-semibold">Partnership expiry (optional)<input type="date" className={inputClass} value={expiry} onChange={(event) => setExpiry(event.target.value)} /></label>
      <label className="text-sm font-semibold sm:col-span-2">Administrator notes (private)<textarea className={`${inputClass} min-h-24 resize-y`} maxLength={2000} value={notes} onChange={(event) => setNotes(event.target.value)} /></label>
    </div>
    <p className="mt-3 text-xs text-muted-foreground">Approval requires a verified paid registration. Inactive, withdrawn and expired partnerships are hidden automatically.</p>
    <Button className="mt-4" disabled={busy} onClick={() => void submit()}>{busy ? <Loader2 className="animate-spin" /> : <Check />} Save partnership status</Button>
  </article>;
}
