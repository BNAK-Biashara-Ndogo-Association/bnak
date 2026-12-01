import { useStepHistory } from "@/hooks/use-step-history";
import { useCallback, useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, CheckCircle2, Download, Loader2, Store } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SavedRegistrationChoice } from "@/components/saved-registration-choice";
import { useAccount } from "@/components/account-context";
import { MpesaPhoneChoice } from "@/components/mpesa-phone-choice";
import { MpesaPaymentStatusPanel } from "@/components/mpesa-payment-status";
import bnakLogo from "@/assets/bnak-logo.png";
import { getMyPartnerApplications, startPartnerPayment, submitPartnerApplication } from "@/lib/partner.functions";
import { commissionIsActive, partnerApplicationSchema, partnerTierName, type PartnerTier } from "@/lib/partner-rules";
import type { MpesaPaymentSession } from "@/lib/mpesa-rules";
import { COUNTIES, PARTNERSHIP_FEES } from "@/lib/site-data";

type PartnerApp = Awaited<ReturnType<typeof getMyPartnerApplications>>[number];
const PARTNER_DRAFT_KEY = "bnak-partner-draft";
const EMPTY_PARTNER = { companyName: "", organisationType: "", registrationNumber: "", contactPerson: "", position: "", phone: "", email: "", county: "" };
const EMPTY_COMMISSION = { products: "", customers: "", location: "", type: "percentage" as "percentage" | "fixed", amount: "", conditions: "", verification: "", paymentArrangements: "" };
const input = "w-full rounded-xl border bg-background px-4 py-3 text-base focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary";

export function PartnerRegistration({ initialTier }: { initialTier?: PartnerTier | undefined } = {}) {
  const { user, loading } = useAccount();
  const qc = useQueryClient();
  const list = useServerFn(getMyPartnerApplications);
  const apps = useQuery({ queryKey: ["partner-applications", user?.id], queryFn: () => list(), enabled: !!user });
  const [form, setForm] = useState(EMPTY_PARTNER);
  const [commissionRequested, setCommissionRequested] = useState(false);
  const [commission, setCommission] = useState({ ...EMPTY_COMMISSION });
  const [areaDescription, setAreaDescription] = useState("");
  const [tier, setTier] = useState<PartnerTier | null>(initialTier ?? null);
  const [packageSelected, setPackageSelected] = useState(false);
  const setTierStep = useCallback((n: number) => setTier(n === 1 ? "county" : n === 2 ? "national" : null), []);
  useStepHistory(tier === "county" ? 1 : tier === "national" ? 2 : 0, setTierStep, "bnakPartnerStep");
  const [applicationId, setApplicationId] = useState<string>(() => crypto.randomUUID());
  const [restored, setRestored] = useState(false);
  const [draftChoicePending, setDraftChoicePending] = useState(false);
  const [savedTier, setSavedTier] = useState<PartnerTier | null>(null);
  // Keep the chosen package and typed details through sign-in, refreshes and Back.
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(PARTNER_DRAFT_KEY) ?? "null") as { commissionRequested?: boolean; commission?: typeof commission; form?: typeof form; areaDescription?: string; tier?: PartnerTier; applicationId?: string } | null;
      if (saved?.commission) setCommission((c) => ({ ...c, ...saved.commission }));
      if (saved?.commissionRequested === true) setCommissionRequested(true);
      if (saved?.form) setForm((f) => ({ ...f, ...saved.form }));
      if (typeof saved?.areaDescription === "string") setAreaDescription(saved.areaDescription);
      if (!initialTier && (saved?.tier === "county" || saved?.tier === "national")) setTier(saved.tier);
      if (saved?.applicationId) setApplicationId(saved.applicationId);
      if (saved?.form && (Object.values(saved.form).some(Boolean) || saved.areaDescription)) {
        const previousTier = saved.tier === "county" || saved.tier === "national" ? saved.tier : initialTier ?? null;
        setSavedTier(previousTier); setTier(previousTier); setDraftChoicePending(true);
      }
    } catch { /* ignore a damaged local draft */ }
    setRestored(true);
  }, []);
  useEffect(() => {
    if (restored && !draftChoicePending && tier && (packageSelected || form !== EMPTY_PARTNER || areaDescription || commissionRequested)) localStorage.setItem(PARTNER_DRAFT_KEY, JSON.stringify({ form, areaDescription, tier, applicationId, commissionRequested, commission }));
  }, [restored, form, areaDescription, tier, applicationId, draftChoicePending, commissionRequested, commission, packageSelected]);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [current, setCurrent] = useState<{ id: string; reference: string } | null>(null);
  const [session, setSession] = useState<MpesaPaymentSession | null>(null);
  const [payPhone, setPayPhone] = useState("");
  const submit = useServerFn(submitPartnerApplication);
  const pay = useServerFn(startPartnerPayment);

  const selected = PARTNERSHIP_FEES.find((f) => f.id === tier);
  function startFresh() {
    if (!window.confirm("Discard your saved partner draft and start fresh with the same package? Existing registrations and payments are kept.")) return;
    localStorage.removeItem(PARTNER_DRAFT_KEY);
    setPackageSelected(false);
    setCommissionRequested(false); setCommission({ ...EMPTY_COMMISSION });
    setForm(EMPTY_PARTNER); setAreaDescription(""); setApplicationId(crypto.randomUUID());
    setCurrent(null); setSession(null); setErrors({}); setMessage("");
    setTier(tier ?? savedTier); setDraftChoicePending(false);
  }
  if (loading) return <p className="mt-5 text-sm text-muted-foreground">Loading…</p>;
  if (draftChoicePending && selected) return <SavedRegistrationChoice packageName={partnerTierName(savedTier ?? tier ?? "county")}
    onContinue={() => { setTier(savedTier); setDraftChoicePending(false); }} onFresh={startFresh}
    onSwitch={() => setTier(null)} />;
  if (!selected) return <div className="mt-5 grid gap-3">
    {apps.data?.filter((a) => a.payment_status === "paid").slice(0, 1).map((a) => <PaidPartner key={a.id} app={a} />)}
    <p className="font-semibold">Choose your partner package</p>
    {draftChoicePending ? <Button variant="outline" onClick={() => { setTier(savedTier); setDraftChoicePending(false); }}>Continue saved registration</Button> : null}
    <div className="grid gap-3 sm:grid-cols-2">{PARTNERSHIP_FEES.map((f) => <Button key={f.id} type="button" variant="outline" onClick={() => { setTier(f.id); setPackageSelected(true); setDraftChoicePending(false); }} aria-label={`Select ${f.name}, ${f.price}`} className="h-auto min-h-32 flex-col items-start whitespace-normal rounded-2xl border-2 bg-card p-5 text-left hover:border-primary/50">
      <span className="font-display text-lg font-bold text-primary">{f.name}</span><span className="text-xl font-bold text-accent">{f.price}</span><span className="text-sm font-normal text-muted-foreground">{f.note}</span>
    </Button>)}</div>
  </div>;
  const chosen = <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-xl border-2 border-primary bg-secondary p-4">
    <span className="min-w-0"><span className="block text-xs font-semibold uppercase tracking-wide text-muted-foreground">Selected package</span><span className="block font-display text-lg font-bold text-primary">{selected.name} · {selected.price}</span></span>
    <Button type="button" variant="outline" size="sm" onClick={() => { setTier(null); if (current) setApplicationId(crypto.randomUUID()); setCurrent(null); setSession(null); }}><ArrowLeft className="h-4 w-4" /> Change package</Button>
  </div>;
  if (!user) return <div className="mt-5 grid gap-4 rounded-2xl border bg-card p-5">
    {chosen}
    <p className="text-sm text-muted-foreground">Next: sign in or create a free account. You will come straight back here with this package to complete your partner KYC and pay online.</p>
    <Button asChild size="lg" className="h-12"><Link to="/auth" search={{ partner: selected.id }}>Continue — sign in or create account</Link></Button>
  </div>;

  const paidApp = apps.data?.find((a) => a.payment_status === "paid");
  const pending = apps.data?.filter((a) => a.payment_status === "pending") ?? [];

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (!tier) return;
    const parsed = partnerApplicationSchema.safeParse({ applicationId, ...form, areaDescription, tier, ...(tier === "county" ? { county: form.county } : {}) });
    if (!parsed.success) { setErrors(Object.fromEntries(parsed.error.issues.map((i) => [i.path.join("."), i.message]))); return; }
    setErrors({}); setBusy(true); setMessage("");
    const result = await submit({ data: parsed.data }).catch(() => null);
    setBusy(false);
    if (!result?.ok) { setMessage(result?.message ?? "Registration could not be saved. Please try again."); return; }
    setCurrent({ id: result.id, reference: result.reference });
    localStorage.removeItem(PARTNER_DRAFT_KEY);
    void qc.invalidateQueries({ queryKey: ["partner-applications"] });
  }

  async function startPay(id: string, phone: string): Promise<MpesaPaymentSession | string> {
    const result = await pay({ data: { applicationId: id, phone } }).catch(() => null);
    if (!result) return "The M-Pesa prompt could not be started. Please try again.";
    return result.ok ? result.session : result.message;
  }
  async function onPay(id: string, reference: string, phone: string) {
    setCurrent({ id, reference }); setBusy(true); setMessage(""); setPayPhone(phone);
    const r = await startPay(id, phone); setBusy(false);
    if (typeof r === "string") setMessage(r); else setSession(r);
  }

  const field = (key: keyof typeof form, label: string, props: React.InputHTMLAttributes<HTMLInputElement> = {}) => <label className="grid gap-1 text-sm font-semibold">
    <span>{label} <span className="text-destructive">*</span></span>
    <input className={input} value={form[key]} onChange={(e) => setForm({ ...form, [key]: e.target.value })} aria-invalid={!!errors[key]} {...props} />
    {errors[key] ? <span className="text-sm font-normal text-destructive">{errors[key]}</span> : null}
  </label>;

  return <div className="mt-5 grid gap-6">
    {paidApp ? <PaidPartner app={paidApp} /> : null}
    {current ? <div className="rounded-2xl border bg-card p-5">
      {chosen}
      <p className="mt-3 font-semibold text-primary">Registration saved · {current.reference}</p>
      {apps.data?.filter((a) => a.id === current.id && a.commission_requested).map((a) => <p key={a.id} className="mt-2 text-sm text-muted-foreground">Commission programme: {commissionIsActive(a.commission_status) ? "active — approved by BNAK" : a.commission_status === "rejected" ? "not approved" : "awaiting administrator review"}. Partnership payment does not approve this arrangement.</p>)}
      {session ? <MpesaPaymentStatusPanel session={session} purpose="partner" reference={current.reference} phone={payPhone}
        onPaid={() => { void qc.invalidateQueries({ queryKey: ["partner-applications"] }); }}
        onRetry={(phone) => { setPayPhone(phone); return startPay(current.id, phone); }} />
        : <MpesaPhoneChoice registeredPhone={form.phone || null} busy={busy} label="Pay partnership fee with M-Pesa" onPay={(phone) => void onPay(current.id, current.reference, phone)} />}
      {message ? <p role="alert" className="mt-3 text-sm text-destructive">{message}</p> : null}
      <Button variant="ghost" className="mt-3" onClick={() => { setCurrent(null); setSession(null); setApplicationId(crypto.randomUUID()); }}>Register another partner</Button>
    </div> : <>
      {pending.length ? <div className="rounded-2xl border bg-card p-5">
        <p className="font-semibold text-primary">Awaiting payment</p>
        <ul className="mt-3 grid gap-2">{pending.map((a) => <li key={a.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-xl border p-3">
          <span className="min-w-0 text-sm"><span className="block truncate font-semibold">{a.company_name}</span>{partnerTierName(a.tier)} · KSh {a.fee.toLocaleString()} · {a.reference}</span>
          <Button size="sm" onClick={() => { setTier(a.tier as PartnerTier); setForm((f) => ({ ...f, phone: a.phone })); setCurrent({ id: a.id, reference: a.reference }); }}>Pay now</Button>
        </li>)}</ul>
      </div> : null}
      <form noValidate onSubmit={(e) => void onSubmit(e)} className="grid gap-5 rounded-2xl border bg-card p-5">
        <fieldset className="grid gap-3"><legend className="mb-2 font-display text-lg font-bold text-primary">1. Your package</legend>
          {chosen}
          {tier === "county" ? <label className="grid gap-1 text-sm font-semibold"><span>County <span className="text-destructive">*</span></span>
            <select className={input} value={form.county} onChange={(e) => setForm({ ...form, county: e.target.value })}><option value="">Choose county</option>{COUNTIES.map((c) => <option key={c}>{c}</option>)}</select>
            {errors["county"] ? <span className="text-sm font-normal text-destructive">{errors["county"]}</span> : null}</label> : null}
        </fieldset>
        <fieldset className="grid gap-3 sm:grid-cols-2"><legend className="mb-2 font-display text-lg font-bold text-primary">2. Company details</legend>
          {field("companyName", "Partner / company name", { autoComplete: "organization" })}
          {field("organisationType", "Business / organisation type", { placeholder: "For example, limited company, SACCO or NGO" })}
          {field("registrationNumber", "Registration number")}
        </fieldset>
        <fieldset className="grid gap-3 sm:grid-cols-2"><legend className="mb-2 font-display text-lg font-bold text-primary">3. Contact person</legend>
          {field("contactPerson", "Full name", { autoComplete: "name" })}
          {field("position", "Position", { autoComplete: "organization-title" })}
          {field("phone", "Phone", { type: "tel", inputMode: "tel", autoComplete: "tel", placeholder: "07XX XXX XXX" })}
          {field("email", "Email", { type: "email", autoComplete: "email" })}
        </fieldset>
        <fieldset className="grid gap-2"><legend className="mb-1 font-display text-lg font-bold text-primary">4. Area of partnership</legend>
          <label className="grid gap-1 text-sm font-semibold"><span>Describe your area(s) of partnership <span className="text-destructive">*</span></span>
            <textarea className={`${input} min-h-32 resize-y`} rows={5} maxLength={600} value={areaDescription} onChange={(e) => setAreaDescription(e.target.value)} aria-invalid={!!errors["areaDescription"]} placeholder="Tell us in your own words what you would like this partnership to cover." />
            <span className="text-xs font-normal text-muted-foreground">Write it your own way — there is no list to choose from. Partnerships are non-exclusive.</span>
            {errors["areaDescription"] ? <span className="text-sm font-normal text-destructive">{errors["areaDescription"]}</span> : null}</label>
        </fieldset>
        <p className="text-sm text-muted-foreground">Commission, sales verification and payment terms are set on each BNAK KAZI listing, not here.</p>
        <p className="text-sm text-muted-foreground">No document uploads needed.</p>
        <Button type="button" variant="ghost" disabled={busy} onClick={startFresh}>Start again — same package</Button>
        {message ? <p role="alert" className="text-sm text-destructive">{message}</p> : null}
        <Button type="submit" size="lg" className="h-12" disabled={busy}>{busy ? <Loader2 className="animate-spin" /> : null}Continue to payment</Button>
      </form>
    </>}
  </div>;
}

function PaidPartner({ app }: { app: PartnerApp }) {
  const [working, setWorking] = useState(false);
  return <div className="rounded-2xl border-2 border-primary bg-secondary p-5">
    <p className="flex items-center gap-2 font-display text-lg font-bold text-primary"><CheckCircle2 className="h-6 w-6" /> Partnership confirmed</p>
    <p className="mt-1 text-sm">{app.company_name} is a {partnerTierName(app.tier)}{app.county ? ` (${app.county})` : ""}. Ref {app.reference} · M-Pesa {app.payment_reference}</p>
    <p className="mt-2 text-sm"><strong>Public directory:</strong> {app.partnership_status === "approved" ? "Approved — visible while active and unexpired" : app.partnership_status === "inactive" ? "Inactive — hidden from the public directory" : app.partnership_status === "withdrawn" ? "Withdrawn — hidden from the public directory" : "Awaiting BNAK approval — not yet publicly listed"}</p>
    {app.commission_requested ? <p className="mt-3 text-sm"><strong>Sales &amp; Commission Programme:</strong> {commissionIsActive(app.commission_status) ? "Active — approved by BNAK" : app.commission_status === "rejected" ? "Not approved" : "Awaiting administrator approval"}{app.commission_review_notes ? ` · ${app.commission_review_notes}` : ""}</p> : null}
    <div className="mt-4 flex flex-wrap gap-2"><Button className="h-12" size="lg" disabled={working} onClick={() => { setWorking(true); void downloadPartnerPoster(app).finally(() => setWorking(false)); }}>
      {working ? <Loader2 className="animate-spin" /> : <Download />}Download Partner Poster
    </Button><Button asChild className="h-12" size="lg" variant="outline"><Link to="/member/kazi"><Store /> Open BNAK KAZI partner studio</Link></Button></div>
  </div>;
}

/** Word-wrap canvas text into at most maxLines lines. */
function wrapText(g: CanvasRenderingContext2D, text: string, maxWidth: number, maxLines = 3): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let line = "";
  for (const word of words) {
    const next = line ? `${line} ${word}` : word;
    if (g.measureText(next).width > maxWidth && line) {
      lines.push(line);
      line = word;
      if (lines.length === maxLines) return lines;
    } else {
      line = next;
    }
  }
  if (line && lines.length < maxLines) lines.push(line);
  return lines;
}

async function downloadPartnerPoster(app: PartnerApp) {
  const c = document.createElement("canvas"); c.width = 1080; c.height = 1350;
  const g = c.getContext("2d");
  if (!g) return;
  const blue = "#123e8c", red = "#d62828", green = "#1b8a3a";
  g.fillStyle = "#ffffff"; g.fillRect(0, 0, 1080, 1350);
  g.fillStyle = blue; g.fillRect(0, 0, 1080, 300);
  g.fillStyle = red; g.fillRect(0, 300, 1080, 16); g.fillStyle = green; g.fillRect(0, 316, 1080, 16);
  try { const img = new Image(); img.src = bnakLogo; await img.decode(); const h = 200, w = (img.naturalWidth / img.naturalHeight) * h; g.fillStyle = "#fff"; g.fillRect(60, 50, w + 20, h); g.drawImage(img, 70, 50, w, h); } catch { /* logo optional */ }
  g.textAlign = "center"; g.fillStyle = blue;
  g.font = "bold 48px sans-serif"; g.fillText("PROUD", 540, 460);
  g.font = "bold 84px sans-serif"; g.fillText(partnerTierName(app.tier).toUpperCase(), 540, 570, 980);
  g.font = "bold 40px sans-serif"; g.fillStyle = red; g.fillText("of Biashara Ndogo Association of Kenya", 540, 640, 980);
  g.fillStyle = "#111"; g.font = "bold 72px sans-serif"; g.fillText(app.company_name, 540, 800, 980);
  g.font = "36px sans-serif"; g.fillStyle = "#444";
  g.fillText(app.county ? `${app.county} County` : "Nationwide", 540, 870, 980);
  const areaLines = wrapText(g, (app.partnership_areas ?? []).join(" · "), 980, 3);
  areaLines.forEach((line, i) => g.fillText(line, 540, 940 + i * 46, 980));
  g.fillStyle = blue; g.fillRect(0, 1180, 1080, 170);
  g.fillStyle = "#fff"; g.font = "bold 36px sans-serif"; g.fillText(`Partner Ref ${app.reference}`, 540, 1250);
  g.font = "30px sans-serif"; g.fillText("biasharandogo.com · Supporting Kenyan MSMEs", 540, 1305);
  const blob = await new Promise<Blob | null>((r) => c.toBlob(r, "image/png"));
  if (!blob) return;
  const url = URL.createObjectURL(blob); const a = document.createElement("a");
  a.href = url; a.download = `BNAK-Partner-${app.reference}.png`; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
}
