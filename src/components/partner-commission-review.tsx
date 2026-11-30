import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Check, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { Tables } from "@/integrations/supabase/types";
import { reviewPartnerCommission } from "@/lib/partner.functions";
import { commissionIsActive, partnerTierName } from "@/lib/partner-rules";

export function PartnerCommissionReview({ application, onSaved }: { application: Tables<"partner_applications">; onSaved: () => Promise<void> }) {
  const review = useServerFn(reviewPartnerCommission);
  const [status, setStatus] = useState<"pending" | "approved" | "rejected">(application.commission_status === "approved" ? "approved" : application.commission_status === "rejected" ? "rejected" : "pending");
  const [notes, setNotes] = useState(application.commission_review_notes ?? "");
  const [busy, setBusy] = useState(false);
  async function save() {
    setBusy(true);
    try {
      const result = await review({ data: { id: application.id, status, notes } });
      if (!result.ok) { toast.error(result.error); return; }
      toast.success("Commission arrangement review saved.");
      await onSaved();
    } catch { toast.error("The review could not be saved. Please try again."); }
    finally { setBusy(false); }
  }
  const fields = [
    ["Products or services", application.commission_products], ["Target customers", application.commission_customers],
    ["Target market / location", application.commission_location],
    ["Commission offered", `${application.commission_type === "fixed" ? "KSh " : ""}${application.commission_amount ?? ""}${application.commission_type === "percentage" ? "%" : ""}`],
    ["Conditions for earning commission", application.commission_conditions],
    ["Sales verification", application.commission_verification], ["Commission payment arrangements", application.commission_payment_arrangements],
  ];
  const input = "w-full rounded-lg border bg-background px-3 py-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary";
  return <article className="rounded-lg border bg-card p-5">
    <h2 className="font-display text-xl font-bold text-primary">{application.company_name}</h2>
    <p className="mt-1 text-sm text-muted-foreground">{partnerTierName(application.tier)} · {application.reference} · Partnership payment: {application.payment_status}</p>
    <p className="mt-2 text-sm">{application.contact_person} · {application.contact_position} · {application.phone} · <span className="break-all">{application.email}</span></p>
    <p className="mt-2 text-sm font-semibold">Commission programme: {commissionIsActive(application.commission_status) ? "Active — approved" : application.commission_status === "rejected" ? "Not approved" : "Pending review"}</p>
    <dl className="mt-5 grid gap-4 text-sm sm:grid-cols-2">{fields.map(([label, value]) => <div key={label}><dt className="font-semibold">{label}</dt><dd className="mt-1 whitespace-pre-wrap break-words text-muted-foreground">{value}</dd></div>)}</dl>
    <div className="mt-5 grid gap-3 border-t pt-4">
      <label className="grid gap-1 text-sm font-semibold">Arrangement status<select className={input} value={status} onChange={(e) => setStatus(e.target.value === "approved" ? "approved" : e.target.value === "rejected" ? "rejected" : "pending")}><option value="pending">Pending review — inactive</option><option value="approved">Approved — active</option><option value="rejected">Rejected — inactive</option></select></label>
      <label className="grid gap-1 text-sm font-semibold">Review notes (optional, visible to partner)<textarea className={`${input} min-h-24`} maxLength={2000} value={notes} onChange={(e) => setNotes(e.target.value)} /></label>
      {application.commission_reviewed_at ? <p className="text-xs text-muted-foreground">Last reviewed: {new Date(application.commission_reviewed_at).toLocaleString("en-KE")}</p> : null}
      <Button disabled={busy} onClick={() => void save()}>{busy ? <Loader2 className="animate-spin" /> : <Check />}Save arrangement review</Button>
    </div>
  </article>;
}