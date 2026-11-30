import { ReferralField } from "@/components/referral-field";
import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { queryOptions, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { CheckCircle2, Download, Loader2 } from "lucide-react";
import { toast } from "sonner";

import { PageHeader, Section } from "@/components/site-parts";
import { MpesaPaymentStatusPanel } from "@/components/mpesa-payment-status";
import { Button } from "@/components/ui/button";
import { BIASHARA_MONDAY_FEE, BIASHARA_MONDAY_TAGLINE, MATERIAL_KINDS, type MaterialKind } from "@/lib/biashara-monday-rules";
import { getMyMonday, registerForMonday, startMondayPayment } from "@/lib/biashara-monday.functions";
import type { MpesaPaymentSession } from "@/lib/mpesa-rules";

const myMondayQuery = queryOptions({ queryKey: ["my-biashara-monday"], queryFn: () => getMyMonday() });
const inputClass = "mt-1.5 min-h-11 w-full rounded-lg border bg-background px-3 py-2.5 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-ring/40";
const dateLabel = (_d: string) => "Every Monday";

export const Route = createFileRoute("/_authenticated/member/biashara-monday")({
  staticData: { sitemap: false },
  validateSearch: (s: Record<string, unknown>): { session?: string } => (typeof s["session"] === "string" ? { session: s["session"] } : {}),
  loader: ({ context }) => context.queryClient.ensureQueryData(myMondayQuery),
  head: () => ({ meta: [
    { title: "My Biashara Monday — Register, Pay & Library | BNAK" },
    { name: "description", content: "Register for Biashara Monday sessions, pay KSh 1,000 by M-Pesa and download your session materials." },
    { property: "og:title", content: "My Biashara Monday — BNAK" },
    { property: "og:description", content: "Your Biashara Monday registrations, payments and library." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  component: MyMonday,
});

function MyMonday() {
  const { data } = useSuspenseQuery(myMondayQuery);
  const search = Route.useSearch();
  const qc = useQueryClient();
  const register = useServerFn(registerForMonday);
  const pay = useServerFn(startMondayPayment);
  const today = new Date().toISOString().slice(0, 10);
  const upcoming = data.sessions.filter((s) => s.session_date >= today);
  const [sessionId, setSessionId] = useState(search.session ?? upcoming[0]?.id ?? "");
  const [form, setForm] = useState({ ...data.profile, referralInput: "", referredByMember: false });
  const [busy, setBusy] = useState(false);
  const [payment, setPayment] = useState<{ session: MpesaPaymentSession; reference: string; id: string } | null>(null);
  const regFor = (id: string) => data.registrations.find((r) => r.session_id === id);
  const selectedReg = regFor(sessionId);

  async function checkout() {
    if (!sessionId) return void toast.error("Choose a Monday session.");
    setBusy(true);
    try {
      let reg = selectedReg ? { id: selectedReg.id, reference: selectedReg.reference } : null;
      if (!reg) {
        const res = await register({ data: { registrationId: crypto.randomUUID(), sessionId, fullName: form.fullName, phone: form.phone, email: form.email, referralInput: form.referralInput, referredByMember: form.referredByMember } });
        if (!res.ok) return void toast.error(res.message);
        reg = { id: res.id, reference: res.reference };
        await qc.invalidateQueries({ queryKey: myMondayQuery.queryKey });
      }
      const p = await pay({ data: { registrationId: reg.id, phone: form.phone } });
      if (!p.ok) return void toast.error(p.message);
      setPayment({ session: p.session, reference: reg.reference, id: reg.id });
      toast.success(p.message);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Something went wrong. Please try again.");
    } finally { setBusy(false); }
  }

  const paidSessions = data.sessions.filter((s) => regFor(s.id)?.payment_status === "paid");

  return (
    <>
      <PageHeader eyebrow="Biashara Monday" title="Register & pay" intro={<>{BIASHARA_MONDAY_TAGLINE} KSh {BIASHARA_MONDAY_FEE.toLocaleString("en-KE")} per session.</>} />
      <Section>
        <div className="grid gap-8 lg:grid-cols-2">
          <div className="rounded-2xl border bg-card p-5">
            <h2 className="text-lg font-bold">1. Choose your Monday</h2>
            <div className="mt-3 space-y-2">
              {upcoming.length === 0 ? <p className="text-sm text-muted-foreground">No upcoming sessions yet.</p> : upcoming.map((s) => {
                const r = regFor(s.id);
                return (
                  <button key={s.id} type="button" onClick={() => { setSessionId(s.id); setPayment(null); }}
                    className={`w-full rounded-xl border p-3 text-left transition ${sessionId === s.id ? "border-primary bg-primary/5 ring-2 ring-primary/30" : "hover:border-primary"}`}>
                    <span className="block text-xs font-semibold uppercase text-muted-foreground">{dateLabel(s.session_date)}</span>
                    <span className="block font-semibold">{s.topic}</span>
                    {r ? <span className={`mt-1 inline-block rounded-full px-2 py-0.5 text-xs font-semibold ${r.payment_status === "paid" ? "bg-secondary text-secondary-foreground" : "bg-muted"}`}>{r.reference} · {r.payment_status === "paid" ? "Paid" : "Awaiting payment"}</span> : null}
                  </button>
                );
              })}
            </div>
            <h2 className="mt-6 text-lg font-bold">2. Your details</h2>
            <label className="mt-3 block text-sm font-medium">Full name<input className={inputClass} value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} /></label>
            <label className="mt-3 block text-sm font-medium">M-Pesa phone<input className={inputClass} inputMode="tel" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></label>
            <label className="mt-3 block text-sm font-medium">Email<input className={inputClass} type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></label>
            {!selectedReg ? <div className="mt-4"><ReferralField value={form.referralInput} onChoice={(yes) => setForm((f) => ({ ...f, referredByMember: yes }))} onChange={(value) => setForm((f) => ({ ...f, referralInput: value }))} /></div> : null}
            {selectedReg?.payment_status === "paid" ? (
              <p className="mt-5 flex items-center gap-2 font-semibold text-primary"><CheckCircle2 className="size-5" /> Paid — receipt {selectedReg.payment_reference}</p>
            ) : (
              <Button variant="accent" className="mt-5 h-12 w-full" disabled={busy || !sessionId} onClick={() => void checkout()}>
                {busy ? <Loader2 className="animate-spin" /> : null} Pay KSh {BIASHARA_MONDAY_FEE.toLocaleString("en-KE")} with M-Pesa
              </Button>
            )}
            {payment ? <div className="mt-4"><MpesaPaymentStatusPanel session={payment.session} purpose="monday" reference={payment.reference} phone={form.phone} onRetry={async (phone) => { const r = await pay({ data: { registrationId: payment.id, phone } }); return r.ok ? r.session : r.message; }} onPaid={() => void qc.invalidateQueries({ queryKey: myMondayQuery.queryKey })} /></div> : null}
          </div>
          <div>
            <h2 className="text-lg font-bold">Biashara Monday Library</h2>
            <p className="text-sm text-muted-foreground">Materials from sessions you have paid for.</p>
            {paidSessions.length === 0 ? <p className="mt-4 rounded-xl border border-dashed p-5 text-sm text-muted-foreground">Your library is empty. Pay for a session to unlock its notes, guides, templates and exercises.</p> : (
              <ul className="mt-4 space-y-4">
                {paidSessions.map((s) => {
                  const items = data.materials.filter((m) => m.session_id === s.id);
                  const r = regFor(s.id);
                  return (
                    <li key={s.id} className="rounded-xl border bg-card p-4">
                      <p className="text-xs font-semibold uppercase text-muted-foreground">{dateLabel(s.session_date)} · {r?.reference} · {r?.attended ? "Attended" : "Attendance not yet recorded"}</p>
                      <p className="font-semibold">{s.topic}</p>
                      {items.length === 0 ? <p className="mt-2 text-sm text-muted-foreground">Materials will appear here once BNAK uploads them.</p> : (
                        <ul className="mt-2 space-y-1.5">
                          {items.map((m) => (
                            <li key={m.id}>
                              {m.url ? <a href={m.url} target="_blank" rel="noreferrer" className="flex items-center gap-2 text-sm font-medium text-primary underline-offset-4 hover:underline">
                                <Download className="size-4" /> {m.title} <span className="text-muted-foreground">({MATERIAL_KINDS[m.kind as MaterialKind] ?? m.kind})</span></a> : <span className="text-sm">{m.title}</span>}
                            </li>
                          ))}
                        </ul>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </div>
      </Section>
    </>
  );
}
