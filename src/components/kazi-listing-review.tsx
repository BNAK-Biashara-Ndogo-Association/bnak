import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";

import { KaziListingHistory } from "@/components/kazi-chat";
import { Button } from "@/components/ui/button";
import { reviewKaziListing } from "@/lib/kazi.functions";
import { kaziCommissionLabel } from "@/lib/kazi-rules";
import type { Tables } from "@/integrations/supabase/types";

export type KaziAdminListing = Tables<"kazi_listings"> & { partner_applications: { company_name: string; reference: string } | null };
const input = "mt-1.5 min-h-11 w-full rounded-lg border bg-background px-3 py-2.5 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-ring/40";
const money = (value: number) => `KSh ${value.toLocaleString("en-KE", { maximumFractionDigits: 2 })}`;

export function KaziListingReview({ listing, onSaved }: { listing: KaziAdminListing; onSaved: () => Promise<void> }) {
  const review = useServerFn(reviewKaziListing);
  const [status, setStatus] = useState(listing.status);
  const [notes, setNotes] = useState(listing.admin_notes ?? "");
  const [busy, setBusy] = useState(false);

  async function save() {
    setBusy(true);
    try {
      const result = await review({ data: { id: listing.id, status: status as "pending" | "approved" | "rejected" | "suspended", notes } });
      if (!result.ok) { toast.error(result.error); return; }
      toast.success("KAZI listing review saved."); await onSaved();
    } catch { toast.error("The listing review could not be saved."); }
    finally { setBusy(false); }
  }

  return <article className="rounded-2xl border bg-card p-5">
    <div className="flex flex-wrap items-start justify-between gap-3"><div><p className="text-xs font-bold uppercase tracking-wide text-muted-foreground">{listing.partner_applications?.company_name ?? "Partner"} · {listing.partner_applications?.reference ?? listing.id.slice(0, 8)}</p><h3 className="mt-1 font-display text-xl font-extrabold text-primary">{listing.title}</h3></div><span className="rounded-full bg-secondary px-3 py-1 text-xs font-bold capitalize text-primary">{listing.status}</span></div>
    <p className="mt-2 text-sm text-muted-foreground">{listing.description}</p>
    <p className="mt-3 text-sm font-semibold text-primary">{money(listing.price)} · {kaziCommissionLabel(listing.commission_type, listing.commission_value)} · {listing.county ? `${listing.county} County` : "All 47 counties"}</p>
    <p className="mt-1 text-xs font-semibold uppercase text-muted-foreground">{listing.kind === "product" ? `Goods · Stock ${listing.stock_quantity ?? "not set"} · ${listing.price_unit ?? "unit not set"}` : `Services · ${listing.availability ?? "availability not set"} · ${listing.service_details ?? "details not set"}`}</p>
    {listing.sales_verification ? <p className="mt-2 text-sm"><strong>Sales verification:</strong> {listing.sales_verification}</p> : null}
    {listing.payment_terms ? <p className="mt-1 text-sm"><strong>Commission payment:</strong> {listing.payment_terms}</p> : null}
    <p className="mt-1 text-sm"><strong>Contact options:</strong> Chat with Partner{Array.isArray(listing.contact_channels) ? (listing.contact_channels as { type: string; value: string }[]).map((c) => ` · ${c.type}: ${c.value}`).join("") : ""}</p>
    <KaziListingHistory listingId={listing.id} />
    <div className="mt-4 grid gap-3 sm:grid-cols-2"><label className="text-sm font-semibold">Review status<select className={input} value={status} onChange={(event) => setStatus(event.target.value)}><option value="pending">Pending</option><option value="approved">Approved</option><option value="rejected">Rejected</option><option value="suspended">Suspended</option></select></label><label className="text-sm font-semibold">Notes for partner<input className={input} maxLength={2000} value={notes} onChange={(event) => setNotes(event.target.value)} /></label></div>
    <Button className="mt-4" disabled={busy} onClick={() => void save()}>{busy ? <Loader2 className="animate-spin" /> : null} Save KAZI review</Button>
  </article>;
}
