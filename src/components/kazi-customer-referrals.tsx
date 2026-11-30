import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { getKaziCustomerReferrals, referKaziCustomer } from "@/lib/referrals.functions";

export function ReferCustomer({ listingId, title }: { listingId: string; title: string }) {
  const send = useServerFn(referKaziCustomer);
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ name: "", phone: "", note: "" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  return <><Button variant="outline" onClick={() => setOpen(true)}>Refer Customer</Button>
    <Dialog open={open} onOpenChange={(value) => { if (!busy) setOpen(value); }}><DialogContent className="max-h-[90dvh] overflow-y-auto"><DialogHeader><DialogTitle>Refer Customer</DialogTitle><DialogDescription>{title}</DialogDescription></DialogHeader>
      <form className="grid gap-4" onSubmit={async (e) => { e.preventDefault(); setBusy(true); setError(""); try { const r = await send({ data: { listingId, ...form } }); if (!r.ok) { setError(r.message); return; } toast.success(`Customer referred. Code: ${r.code}`); setForm({ name: "", phone: "", note: "" }); setOpen(false); await qc.invalidateQueries({ queryKey: ["kazi-customers"] }); } catch { setError("The customer could not be referred. Please try again."); } finally { setBusy(false); } }}>
        <label className="text-sm font-semibold">Customer name *<input required minLength={2} maxLength={120} className="mt-1 min-h-11 w-full rounded-lg border bg-background px-3" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></label>
        <label className="text-sm font-semibold">Customer phone *<input required type="tel" minLength={9} maxLength={20} className="mt-1 min-h-11 w-full rounded-lg border bg-background px-3" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></label>
        <label className="text-sm font-semibold">Note (optional)<textarea maxLength={500} className="mt-1 w-full rounded-lg border bg-background p-3" value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} /></label>
        <p className="text-xs text-muted-foreground">Share customer details only with their permission.</p>{error ? <p role="alert" className="text-sm text-destructive">{error}</p> : null}<Button type="submit" disabled={busy}>{busy ? "Submitting…" : "Refer Customer"}</Button>
      </form>
    </DialogContent></Dialog></>;
}

export function KaziCustomers({ titles }: { titles: Record<string, string> }) {
  const query = useQuery({ queryKey: ["kazi-customers"], queryFn: () => getKaziCustomerReferrals() });
  if (query.isPending) return <p role="status">Loading customers…</p>;
  if (query.isError) return <p role="alert">Customers could not be loaded. <Button variant="link" onClick={() => void query.refetch()}>Try again</Button></p>;
  return query.data.length ? <ul className="grid gap-3">{query.data.map((r) => <li key={r.id} className="rounded-lg border bg-card p-4 text-sm"><strong className="text-primary">{r.customer_name}</strong><p>{r.customer_phone} · {titles[r.listing_id] ?? "KAZI opportunity"}</p><p className="mt-1 font-mono text-xs">{r.referral_code}</p><p className="text-xs text-muted-foreground">{r.mine ? "Referred by you" : "Referred to your business"} · {new Date(r.created_at).toLocaleDateString("en-KE")}</p>{r.note ? <p className="mt-2">{r.note}</p> : null}</li>)}</ul> : <p className="py-6 text-sm text-muted-foreground">No customer referrals yet.</p>;
}