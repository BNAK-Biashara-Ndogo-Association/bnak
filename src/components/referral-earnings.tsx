import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { Copy, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { getMyReferralHub, getAdminCommissions, advanceCommission } from "@/lib/referrals.functions";
import { PROGRAMME_LABELS, REFERRAL_RATES, nextCommissionStatus, referralUrl } from "@/lib/referral-rules";

const money = (n: number) => `KSh ${n.toLocaleString("en-KE", { maximumFractionDigits: 2 })}`;
type Hub = Awaited<ReturnType<typeof getMyReferralHub>>;

export function CommissionRows({ rows }: { rows: Extract<Hub, { active: true }>["commissions"] }) {
  return rows.length ? <ul className="grid gap-3">{rows.map((row) => <li key={row.id} className="grid gap-2 rounded-lg border bg-card p-4 sm:grid-cols-[1fr_auto]">
    <div><p className="text-xs font-semibold text-primary">{PROGRAMME_LABELS[row.programme] ?? row.programme}</p><p className="mt-1 text-sm">{row.description}</p><p className="mt-1 text-xs text-muted-foreground">{new Date(row.created_at).toLocaleDateString("en-KE")}{row.payout_reference ? ` · Payout: ${row.payout_reference}` : ""}</p></div>
    <div className="text-sm"><strong className="text-primary">{money(row.commission_amount)}</strong><p className="capitalize text-muted-foreground">{row.status}</p></div>
  </li>)}</ul> : <p className="py-6 text-sm text-muted-foreground">No commissions in this category yet.</p>;
}

export function ReferralEarnings({ hub }: { hub: Hub }) {
  if (!hub.active) return <div className="grid gap-3 border-y py-6"><p>Activate or renew your BNAK membership to access referral earnings.</p><Button asChild variant="outline"><Link to="/member">My membership</Link></Button></div>;
  const url = hub.code && typeof window !== "undefined" ? referralUrl(window.location.origin, "/join", hub.code) : "";
  return <div className="grid gap-6">
    <div className="grid gap-3 border-y py-5"><h2 className="font-display text-xl font-bold text-primary">Your BNAK referral identity</h2><p className="font-mono font-semibold">{hub.code ?? "Membership number unavailable"}</p>
      <label className="text-sm font-semibold">Referral link<input readOnly value={url} className="mt-1.5 min-h-11 w-full rounded-lg border bg-background px-3 text-sm" onFocus={(e) => e.target.select()} /></label>
      <Button variant="outline" disabled={!url} onClick={() => void navigator.clipboard.writeText(url).then(() => toast.success("Referral link copied.")).catch(() => toast.error("Select and copy the link above."))}><Copy /> Copy referral link</Button>
      <div className="grid gap-2 sm:grid-cols-3">{([['membership', 'Membership'], ['monday', 'Biashara Monday'], ['event', 'Paid events']] as const).map(([key, title]) => <div key={key} className="rounded-lg bg-secondary p-3 text-sm"><strong className="block text-primary">{title} · {REFERRAL_RATES[key]}%</strong>{key !== "membership" && hub.code ? <Button size="sm" variant="link" className="px-0" onClick={() => void navigator.clipboard.writeText(referralUrl(window.location.origin, key === "monday" ? "/biashara-monday" : "/resources", hub.code ?? "")).then(() => toast.success("Referral link copied."))}>Copy programme link</Button> : null}</div>)}</div>
      <p className="text-sm text-muted-foreground">KAZI commission is set on each partner listing. Earnings are recorded only after verified payment or a verified sale.</p>
    </div>
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">{["pending", "verified", "approved", "paid"].map((status) => <article key={status} className="rounded-lg border bg-card p-4"><p className="text-xs font-semibold capitalize text-muted-foreground">{status}</p><strong className="mt-2 block text-lg text-primary">{money(hub.commissions.filter((r) => r.status === status).reduce((n, r) => n + r.commission_amount, 0))}</strong></article>)}</div>
    <Tabs defaultValue="all"><TabsList className="grid h-auto w-full grid-cols-2 sm:grid-cols-5">{["all", "membership", "monday", "event", "kazi"].map((key) => <TabsTrigger key={key} value={key} className="min-h-11">{key === "all" ? "All earnings" : PROGRAMME_LABELS[key]}</TabsTrigger>)}</TabsList>{["all", "membership", "monday", "event", "kazi"].map((key) => <TabsContent key={key} value={key}><CommissionRows rows={hub.commissions.filter((r) => key === "all" || r.programme === key)} /></TabsContent>)}</Tabs>
  </div>;
}

export function AdminCommissionLedger() {
  const query = useQuery({ queryKey: ["admin-referral-commissions"], queryFn: () => getAdminCommissions() });
  const qc = useQueryClient();
  const advance = useServerFn(advanceCommission);
  const [status, setStatus] = useState("pending");
  const [programme, setProgramme] = useState("");
  const [busy, setBusy] = useState("");
  const [references, setReferences] = useState<Record<string, string>>({});
  const [notes, setNotes] = useState<Record<string, string>>({});
  if (query.isPending) return <Loader2 className="animate-spin" aria-label="Loading commissions" />;
  if (query.isError) return <p role="alert">Commissions could not be loaded. <Button variant="link" onClick={() => void query.refetch()}>Try again</Button></p>;
  const rows = query.data.filter((r) => r.status === status && (!programme || r.programme === programme));
  return <section className="grid gap-4"><h2 className="font-display text-xl font-bold text-primary">Referral commissions</h2>
    <label className="text-sm font-semibold">Programme<select value={programme} onChange={(e) => setProgramme(e.target.value)} className="mt-1 min-h-11 w-full rounded-lg border bg-background px-3"><option value="">All programmes</option>{Object.entries(PROGRAMME_LABELS).map(([key, name]) => <option key={key} value={key}>{name}</option>)}</select></label>
    <Tabs value={status} onValueChange={setStatus}><TabsList className="grid h-auto w-full grid-cols-2 sm:grid-cols-4">{["pending", "verified", "approved", "paid"].map((key) => <TabsTrigger className="min-h-11 capitalize" value={key} key={key}>{key}</TabsTrigger>)}</TabsList></Tabs>
    {rows.length === 0 ? <p className="py-6 text-sm text-muted-foreground">No matching commissions.</p> : rows.map((r) => { const next = nextCommissionStatus(r.status); return <article key={r.id} className="grid gap-3 rounded-lg border bg-card p-4">
      <div className="flex flex-wrap justify-between gap-2"><div><h3 className="font-semibold text-primary">{r.member_name} · {r.member_number ?? "Member"}</h3><p className="text-sm">{PROGRAMME_LABELS[r.programme]} · {r.description}</p></div><strong className="text-primary">{money(r.commission_amount)}</strong></div>
      <p className="text-xs text-muted-foreground">Base {money(r.base_amount)}{r.rate_percent ? ` · ${r.rate_percent}%` : ""} · {r.status}{r.payout_reference ? ` · Payout: ${r.payout_reference}` : ""}</p>
      {next ? <><label className="text-sm font-semibold">Review notes (optional)<textarea className="mt-1 w-full rounded-lg border bg-background p-3" maxLength={500} value={notes[r.id] ?? r.admin_notes ?? ""} onChange={(e) => setNotes((n) => ({ ...n, [r.id]: e.target.value }))} /></label>
        {next === "paid" ? <label className="text-sm font-semibold">Payout reference *<input className="mt-1 min-h-11 w-full rounded-lg border bg-background px-3" maxLength={120} value={references[r.id] ?? ""} onChange={(e) => setReferences((n) => ({ ...n, [r.id]: e.target.value }))} /></label> : null}
        <Button disabled={!!busy || (next === "paid" && (references[r.id] ?? "").trim().length < 3)} onClick={async () => { setBusy(r.id); try { const result = await advance({ data: { id: r.id, status: next, reference: references[r.id] ?? "", notes: notes[r.id] ?? r.admin_notes ?? "" } }); if (!result.ok) toast.error(result.message); else { toast.success(`Commission ${next}.`); await qc.invalidateQueries({ queryKey: ["admin-referral-commissions"] }); await qc.invalidateQueries({ queryKey: ["my-referral-hub"] }); } } catch { toast.error("The commission could not be updated."); } finally { setBusy(""); } }}>Mark {next}</Button>
      </> : null}
    </article>; })}
  </section>;
}