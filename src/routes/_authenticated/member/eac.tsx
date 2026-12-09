import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useRef, useState } from "react";
import { Camera, Check, CheckCircle2, ChevronLeft, ChevronRight, FileUp, Info, Loader2, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DiscardRegistrationButton, SavedRegistrationChoice } from "@/components/saved-registration-choice";
import { useStepHistory } from "@/hooks/use-step-history";
import { MpesaPaymentStatusPanel } from "@/components/mpesa-payment-status";
import { useAccount } from "@/components/account-context";
import { FOREIGN_SIGNUP_IDENTITY_KEY, FOREIGN_SIGNUP_ID_TYPES, verifiedAccountContact } from "@/lib/account-rules";
import { supabase } from "@/integrations/supabase/client";
import { COUNTIES } from "@/lib/site-data";
import { AGE_OPTIONS, GENDER_OPTIONS, TURNOVER_RANGES } from "@/lib/form-rules";
import { LOAN_FILE_TYPES, LOAN_MAX_FILE_BYTES, validLoanFileHeader } from "@/lib/loan-rules";
import {
  EAC_BUSINESS_TYPES, EAC_COUNTRIES, EAC_DOCUMENT_KINDS, EAC_DOCUMENT_LABELS, EAC_ID_TYPES, EAC_PACKAGES,
  eacApplicationSchema, eacPackage, recommendEacPackage, type EacApplicationInput, type EacPackageId,
} from "@/lib/eac-rules";
import { createMembershipCertificate, downloadCertificate } from "@/lib/membership-certificate";
import { startEacMpesaPayment, submitEacApplication } from "@/lib/eac.functions";
import type { MpesaPaymentSession } from "@/lib/mpesa-rules";
import { canAutosaveDraft, clearDraft, loadDraft, saveDraft, type EacDraft } from "@/lib/registration-draft";

export const Route = createFileRoute("/_authenticated/member/eac")({
  staticData: { sitemap: false },
  validateSearch: (search: Record<string, unknown>): { package?: EacPackageId; country?: string } => {
    const value = search["package"]; const country = search["country"];
    return { ...(EAC_PACKAGES.some((p) => p.id === value) ? { package: value as EacPackageId } : {}), ...((EAC_COUNTRIES as readonly unknown[]).includes(country) ? { country: country as string } : {}) };
  },
  head: () => ({
    meta: [
      { title: "EAC KYC Registration — BNAK" },
      { name: "description", content: "KYC and documentation assistance for businesses from other East African Community countries operating in Kenya." },
      { property: "og:title", content: "EAC KYC Registration — BNAK" },
      { property: "og:description", content: "Register your EAC business in Kenya with BNAK documentation assistance." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: EacPage,
});

type Doc = EacApplicationInput["documents"][number];
type Tracked = { id: string; reference: string; package: string; fee: number; status: string; payment_status: string; created_at: string; phone: string; full_name: string; business_name: string; nationality_country: string; turnover_range: string | null };
const inputClass = "mt-1.5 h-12 w-full rounded-xl border bg-background px-4 text-base focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary";
const label = (value: string) => value.replaceAll("_", " ").replace(/\b\w/g, (c) => c.toUpperCase());
const EAC_STEPS = ["About you", "Business in Kenya", "Documents & package"];

export const EAC_DISCLAIMER = "BNAK provides documentation and registration assistance only. We do not issue government documents and cannot guarantee that any government office will issue a passport, ID, permit, certificate or other document.";

function EacPage() {
  const navigate = useNavigate();
  const submit = useServerFn(submitEacApplication);
  const pay = useServerFn(startEacMpesaPayment);
  const search = Route.useSearch();
  const { user } = useAccount();
  const contact = verifiedAccountContact(user);
  const [form, setForm] = useState<Record<string, string>>(() => ({ branches: "1", idType: "Passport", country: search.country ?? "" }));
  const [docs, setDocs] = useState<Doc[]>([]);
  const [missing, setMissing] = useState(false);
  const [agree, setAgree] = useState(false);
  const [chosen, setChosen] = useState<EacPackageId | null>(search.package ?? null);
  const [step, setStep] = useState(0);
  const [savedRegistration, setSavedRegistration] = useState<EacDraft | null>(null);
  const [draftChoicePending, setDraftChoicePending] = useState(false);
  const [choosingPackage, setChoosingPackage] = useState(false);
  useStepHistory(step, setStep, "bnakEacStep");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [tracked, setTracked] = useState<Tracked[]>([]);
  const [session, setSession] = useState<{ s: MpesaPaymentSession; id: string } | null>(null);
  const [phones, setPhones] = useState<Record<string, string>>({});
  const [payBusy, setPayBusy] = useState("");
  const submissionId = useRef<string>(crypto.randomUUID());
  const awaitingFreshInput = useRef(false);
  function updateField(key: string, value: string) {
    awaitingFreshInput.current = false;
    setForm((f) => ({ ...f, [key]: value }));
  }
  const set = (key: string) => (e: { target: { value: string } }) => updateField(key, e.target.value);
  const recommended = recommendEacPackage({ businessType: form["businessType"] ?? "", branches: Number(form["branches"]) || 1 });
  const selected = chosen ?? recommended;
  const selectedPackage = eacPackage(selected);

  async function load() {
    const { data } = await supabase.from("eac_kyc_applications").select("id,reference,package,fee,status,payment_status,created_at,phone,full_name,business_name,nationality_country,turnover_range").order("created_at", { ascending: false });
    setTracked(data ?? []);
  }
  useEffect(() => { void load(); }, [user?.id]);
  useEffect(() => {
    setChosen(search.package ?? null);
    setForm((current) => ({
      ...current,
      country: search.country ?? current["country"] ?? "",
      fullName: current["fullName"] || (typeof user?.user_metadata["full_name"] === "string" ? user.user_metadata["full_name"] : ""),
      phone: current["phone"] || (typeof user?.user_metadata["phone"] === "string" ? user.user_metadata["phone"] : ""),
      email: current["email"] || user?.email || "",
    }));
  }, [search.package, search.country, user?.id]);
  const restored = useRef(false);
  const [restoredOwner, setRestoredOwner] = useState<string | null>(null);
  useEffect(() => {
    restored.current = false;
    const draft = user ? loadDraft("eac", user.id) : null;
    awaitingFreshInput.current = !draft;
    if (draft) {
      submissionId.current = draft.applicationId ?? crypto.randomUUID();
      setForm((current) => ({ ...current, ...draft.form, country: draft.country }));
      setDocs(draft.docs as Doc[]); setMissing(draft.missing); setStep(draft.step);
      if (draft.package && EAC_PACKAGES.some((p) => p.id === draft.package)) setChosen(draft.package as EacPackageId);
    } else if (contact && search.country) {
      try {
        const saved = sessionStorage.getItem(FOREIGN_SIGNUP_IDENTITY_KEY);
        const identity = saved ? JSON.parse(saved) as { email?: string; phone?: string; country?: string; idType?: string; idNumber?: string; age?: number } : null;
        const matches = contact.email ? identity?.email === contact.email : identity?.phone === contact.phone;
        if (matches && identity?.country === search.country &&
          typeof identity.idNumber === "string" && identity.idNumber.length <= 40 &&
          FOREIGN_SIGNUP_ID_TYPES.some((type) => type === identity.idType)) {
          const age = identity.age;
          const ageGroup = typeof age === "number" && age >= 18 && age <= 120
            ? AGE_OPTIONS[age <= 24 ? 0 : age <= 35 ? 1 : age <= 45 ? 2 : age <= 60 ? 3 : 4]
            : "";
          setForm((current) => ({ ...current, idType: identity.idType ?? "Passport", idNumber: identity.idNumber ?? "", ageGroup }));
        }
      } catch { /* The member can enter the details during KYC. */ }
    }
    setSavedRegistration(draft); setDraftChoicePending(!!draft);
    setRestoredOwner(user?.id ?? null);
    restored.current = true;
  }, [user?.id, search.package, search.country]);
  useEffect(() => {
    if (!user || !canAutosaveDraft(user.id, restoredOwner, draftChoicePending || choosingPackage) || !restored.current || busy || awaitingFreshInput.current) return;
    saveDraft(user.id, { kind: "eac", applicationId: submissionId.current, package: chosen ?? search.package ?? null, country: form["country"] ?? "", step, form, docs, missing, savedAt: Date.now() });
  }, [user?.id, restoredOwner, form, docs, missing, step, chosen, draftChoicePending, choosingPackage]);

  async function discardRegistration() {
    if (busy) return;
    awaitingFreshInput.current = true;
    if (user) clearDraft("eac", user.id);
    await navigate({ to: "/", replace: true });
  }

  function nextStep() {
    const required = step === 0
      ? ["country", "region", "town", "fullName", "phone", ...(contact?.phone ? [] : ["email"]), "gender", "ageGroup"]
      : ["businessName", "businessType", "turnoverRange", "kenyaCounty", "kenyaConstituency", "kenyaWard", "kenyaLocation", "branches"];
    if (required.some((key) => !form[key]?.trim())) {
      setError("Please complete all required fields before continuing.");
      return;
    }
    if (step === 0 && form["citizenConfirmed"] !== "yes") {
      setError("Confirm you are a citizen of the selected country.");
      return;
    }
    setError("");
    setStep((current) => Math.min(2, current + 1));
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function send(e: React.FormEvent) {
    e.preventDefault();
    if (step < 2) { nextStep(); return; }
    setError("");
    const payload = { ...form, submissionId: submissionId.current, documents: docs, documentsMissing: missing, package: selected, disclaimerAccepted: agree, citizenConfirmed: form["citizenConfirmed"] === "yes",
      yearsOperating: form["yearsOperating"] || undefined, idNumber: form["idNumber"] || undefined, documentsNote: form["documentsNote"] || undefined };
    const parsed = eacApplicationSchema.safeParse(payload);
    if (!parsed.success) { setError(parsed.error.issues[0]?.message ?? "Check your details"); return; }
    setBusy(true);
    try {
      const res = await submit({ data: parsed.data });
      if (!res.ok) { setError(res.message); return; }
      try { sessionStorage.removeItem(FOREIGN_SIGNUP_IDENTITY_KEY); } catch { /* Storage is unavailable. */ }
      submissionId.current = crypto.randomUUID();
      if (user) clearDraft("eac", user.id);
      setForm({
        branches: "1", idType: "Passport", country: search.country ?? "",
        fullName: typeof user?.user_metadata["full_name"] === "string" ? user.user_metadata["full_name"] : "",
        phone: typeof user?.user_metadata["phone"] === "string" ? user.user_metadata["phone"] : "", email: user?.email ?? "",
      });
      setDocs([]); setMissing(false); setAgree(false); setChosen(search.package ?? null); setStep(0);
      await load();
      document.getElementById("eac-tracking")?.scrollIntoView({ behavior: "smooth" });
    } catch { setError("Your application could not be saved. Please try again."); }
    finally { setBusy(false); }
  }

  async function startPay(app: Tracked) {
    setPayBusy(app.id); setError("");
    try {
      const res = await pay({ data: { applicationId: app.id, phone: phones[app.id] ?? "" } });
      if (res.ok) setSession({ s: res.session, id: app.id }); else setError(res.message);
    } catch { setError("The M-Pesa prompt could not be started. No payment has been confirmed."); }
    finally { setPayBusy(""); }
  }

  if (draftChoicePending && !choosingPackage && savedRegistration) return <SavedRegistrationChoice
    packageName={eacPackage(savedRegistration.package ?? selected)?.name ?? "EAC support"} step={savedRegistration.step}
    onContinue={() => setDraftChoicePending(false)} onDiscard={discardRegistration} onSwitch={() => setChoosingPackage(true)} />;
  if (choosingPackage) return <section className="mx-auto grid max-w-3xl gap-4 px-5 py-10">
    <h1 className="font-display text-2xl font-bold text-primary">Choose your EAC package</h1>
    {EAC_PACKAGES.map((p) => <Button key={p.id} variant="outline" className="h-auto min-h-14 whitespace-normal" onClick={() => { setChosen(p.id); setChoosingPackage(false); setDraftChoicePending(false); }}>{p.name} · KSh {p.amount.toLocaleString("en-KE")}</Button>)}
    <Button variant="ghost" onClick={() => setChoosingPackage(false)}>Back</Button>
  </section>;
  return <div className="mx-auto grid max-w-3xl gap-6 px-4 py-8">
    <header>
      <h1 className="font-display text-3xl font-bold text-primary">EAC KYC registration</h1>
      <p className="mt-2 text-muted-foreground">Three short steps — usually about 3 minutes when your documents are ready.</p>
      <div className="mt-4 rounded-xl border border-primary/30 bg-secondary p-4 text-sm" aria-live="polite">
        <strong className="text-primary">{form["country"] || "Choose your country"}</strong> · {selectedPackage?.name} · KSh {selectedPackage?.amount.toLocaleString("en-KE")}
      </div>
      <p className="mt-3 flex gap-2 rounded-xl border border-primary/30 bg-secondary p-4 text-sm"><Info className="mt-0.5 h-4 w-4 shrink-0 text-primary" />{EAC_DISCLAIMER}</p>
    </header>

    {tracked.length ? <section id="eac-tracking" aria-label="My EAC applications" className="grid gap-3 rounded-xl border bg-card p-4">
      <h2 className="font-display text-lg font-bold text-primary">Track my EAC applications</h2>
      {tracked.map((app) => <div key={app.id} className="rounded-lg bg-secondary p-3 text-sm">
        <div className="flex flex-wrap justify-between gap-2"><strong>{app.reference}</strong><span className="font-semibold text-primary">{label(app.status)}</span></div>
        <p className="mt-1 text-xs text-muted-foreground">{eacPackage(app.package)?.name} · KSh {app.fee.toLocaleString("en-KE")} · Payment: {app.payment_status === "recorded" ? "Received" : "Not paid"} · {new Date(app.created_at).toLocaleDateString("en-KE")}</p>
        <p className="mt-2 text-sm"><strong>Monthly turnover:</strong> {app.turnover_range ?? "Not provided"}</p>
        {app.payment_status !== "recorded" ? <div className="mt-3 grid gap-2 sm:grid-cols-[1fr_auto] sm:items-end">
          <label className="text-xs font-semibold">Kenyan M-Pesa number<input type="tel" className={inputClass} value={phones[app.id] ?? ""} placeholder="07XX XXX XXX" onChange={(e) => setPhones((p) => ({ ...p, [app.id]: e.target.value }))} /></label>
          <Button variant="accent" className="h-12" disabled={!!payBusy} onClick={() => void startPay(app)}>{payBusy === app.id ? <Loader2 className="animate-spin" /> : null} Pay KSh {app.fee.toLocaleString("en-KE")}</Button>
        </div> : null}
        {app.status === "verified" && app.payment_status === "recorded" ? <Button variant="outline" className="mt-3 w-full" onClick={() => void createMembershipCertificate({ holderName: app.full_name, businessName: app.business_name, packageName: eacPackage(app.package)?.name ?? app.package, number: app.reference, country: app.nationality_country, scheme: "EAC Support Package" }).then((pdf) => downloadCertificate(pdf, app.reference))}>Download package certificate</Button> : null}
        {session?.id === app.id ? <MpesaPaymentStatusPanel session={session.s} purpose="eac" reference={app.reference} phone={phones[app.id] ?? null} onRetry={async (phone) => { const r = await pay({ data: { applicationId: app.id, phone } }); return r.ok ? r.session : r.message; }} onPaid={() => void load()} /> : null}
      </div>)}
    </section> : null}

    <div>
      <div className="mb-3 h-2 overflow-hidden rounded-full bg-secondary"><div className="h-full rounded-full bg-accent transition-all" style={{ width: `${((step + 1) / 3) * 100}%` }} /></div>
      <ol className="mb-6 grid grid-cols-3 gap-2" aria-label="EAC registration progress">
        {EAC_STEPS.map((title, index) => <li key={title} aria-current={index === step ? "step" : undefined} className={`text-center text-xs font-semibold ${index <= step ? "text-primary" : "text-muted-foreground"}`}>
          <span className={`mx-auto mb-1 flex h-9 w-9 items-center justify-center rounded-full ${index <= step ? "bg-primary text-primary-foreground" : "bg-secondary"}`}>{index < step ? <Check className="h-4 w-4" /> : index + 1}</span>{title}
        </li>)}
      </ol>
    </div>

    <form onSubmit={(e) => void send(e)} className="grid gap-6">
      {step === 0 ? <fieldset className="grid gap-4 rounded-xl border bg-card p-4 sm:grid-cols-2">
        <legend className="px-1 font-display text-lg font-bold text-primary">1. About you</legend>
        {search.country ? <div className="sm:col-span-2">
          <label className="font-semibold">Home country<input className={`${inputClass} bg-secondary`} value={form["country"] ?? search.country} readOnly aria-readonly="true" /></label>
          <p className="mt-1.5 text-xs text-muted-foreground">Already selected on Join. You do not need to choose it again.</p>
        </div> : <label className="font-semibold sm:col-span-2">Country *<select className={inputClass} value={form["country"] ?? ""} onChange={set("country")}><option value="">Choose…</option>{EAC_COUNTRIES.map((c) => <option key={c}>{c}</option>)}</select></label>}
        <label className="font-semibold">Region / Province / District *<input className={inputClass} value={form["region"] ?? ""} onChange={set("region")} /></label>
        <label className="font-semibold">Town *<input className={inputClass} value={form["town"] ?? ""} onChange={set("town")} /></label>
        <label className="flex items-start gap-3 rounded-lg bg-secondary p-3 font-semibold sm:col-span-2"><input type="checkbox" className="mt-1 h-5 w-5" checked={form["citizenConfirmed"] === "yes"} onChange={(e) => updateField("citizenConfirmed", e.target.checked ? "yes" : "")} />I confirm I am a citizen of {form["country"] || "the selected country"}. You can only register from your own country.</label>
        <label className="font-semibold">Full name *<input className={inputClass} autoComplete="name" value={form["fullName"] ?? ""} onChange={set("fullName")} /></label>
        <label className="font-semibold">Phone *<input type="tel" autoComplete="tel" className={inputClass} value={form["phone"] ?? ""} onChange={set("phone")} /></label>
        <label className="font-semibold">{contact?.phone ? "Email address (optional)" : "Account email *"}<input type="email" readOnly={!!user?.email} className={`${inputClass} ${user?.email ? "bg-secondary" : ""}`} value={form["email"] ?? ""} onChange={set("email")} /></label>
        <label className="font-semibold">Sex *<select className={inputClass} value={form["gender"] ?? ""} onChange={set("gender")}><option value="">Choose…</option>{GENDER_OPTIONS.map((g) => <option key={g}>{g}</option>)}</select></label>
        <label className="font-semibold">Age bracket *<select className={inputClass} value={form["ageGroup"] ?? ""} onChange={set("ageGroup")}><option value="">Choose…</option>{AGE_OPTIONS.map((a) => <option key={a}>{a}</option>)}</select></label>
        <label className="font-semibold">ID type *<select className={inputClass} value={form["idType"]} onChange={set("idType")}>{EAC_ID_TYPES.map((t) => <option key={t}>{t}</option>)}</select></label>
        <label className="font-semibold sm:col-span-2">ID / passport number <span className="font-normal text-muted-foreground">(optional)</span><input className={inputClass} value={form["idNumber"] ?? ""} onChange={set("idNumber")} /></label>
      </fieldset> : null}

      {step === 1 ? <fieldset className="grid gap-4 rounded-xl border bg-card p-4 sm:grid-cols-2">
        <legend className="px-1 font-display text-lg font-bold text-primary">2. Business in Kenya</legend>
        <label className="font-semibold">Business name *<input className={inputClass} value={form["businessName"] ?? ""} onChange={set("businessName")} /></label>
        <label className="font-semibold">Type of business *<select className={inputClass} value={form["businessType"] ?? ""} onChange={set("businessType")}><option value="">Choose…</option>{EAC_BUSINESS_TYPES.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}</select></label>
        <label className="font-semibold sm:col-span-2">Monthly business turnover range *<select className={inputClass} value={form["turnoverRange"] ?? ""} onChange={set("turnoverRange")}><option value="">Choose…</option>{TURNOVER_RANGES.map((range) => <option key={range}>{range}</option>)}</select></label>
        <label className="font-semibold">Kenya county *<select className={inputClass} value={form["kenyaCounty"] ?? ""} onChange={set("kenyaCounty")}><option value="">Choose…</option>{COUNTIES.map((c) => <option key={c}>{c}</option>)}</select></label>
        <label className="font-semibold">Constituency *<input className={inputClass} value={form["kenyaConstituency"] ?? ""} onChange={set("kenyaConstituency")} /></label>
        <label className="font-semibold">Ward *<input className={inputClass} value={form["kenyaWard"] ?? ""} onChange={set("kenyaWard")} /></label>
        <label className="font-semibold">Estate / market *<input className={inputClass} value={form["kenyaLocation"] ?? ""} onChange={set("kenyaLocation")} /></label>
        <label className="font-semibold">Number of branches in Kenya *<input type="number" min={1} className={inputClass} value={form["branches"]} onChange={set("branches")} /></label>
        <label className="font-semibold">Years operating <span className="font-normal text-muted-foreground">(optional)</span><input type="number" min={0} className={inputClass} value={form["yearsOperating"] ?? ""} onChange={set("yearsOperating")} /></label>
      </fieldset> : null}

      {step === 2 ? <>
        <fieldset className="grid gap-4 rounded-xl border bg-card p-4">
          <legend className="px-1 font-display text-lg font-bold text-primary">3. Reference numbers</legend>
          <p className="text-sm text-muted-foreground">No document uploads needed. Add any business registration, permit or KRA PIN numbers we can use for verification.</p>
          <label className="font-semibold">Registration / reference numbers <span className="font-normal text-muted-foreground">(optional)</span><textarea className="mt-1.5 w-full rounded-xl border bg-background p-3" rows={3} maxLength={500} value={form["documentsNote"] ?? ""} onChange={set("documentsNote")} /></label>
        </fieldset>
        <fieldset className="grid gap-3 rounded-xl border bg-card p-4">
          <legend className="px-1 font-display text-lg font-bold text-primary">Support package</legend>
          <p className="text-sm text-muted-foreground">Recommended for you: <strong className="text-primary">{eacPackage(recommended)?.name}</strong>, based on your business type and branches.</p>
          {EAC_PACKAGES.map((p) => <button type="button" key={p.id} aria-pressed={selected === p.id} onClick={() => setChosen(p.id)}
            className={`rounded-xl border-2 p-4 text-left transition active:scale-[0.99] ${selected === p.id ? "border-primary bg-secondary" : "border-border"}`}>
            <span className="flex flex-wrap items-center justify-between gap-2"><strong className="font-display text-lg">{p.name} — KSh {p.amount.toLocaleString("en-KE")}</strong>{p.id === recommended ? <span className="rounded-full bg-primary px-2 py-0.5 text-xs text-primary-foreground">Recommended</span> : null}{selected === p.id ? <CheckCircle2 className="text-primary" /> : null}</span>
            <span className="mt-1 block text-sm text-muted-foreground">{p.description}</span>
          </button>)}
        </fieldset>
        <div className="rounded-xl bg-secondary p-4 text-sm"><strong>Review:</strong> {form["fullName"]} · {form["businessName"]}<br /><span className="text-muted-foreground">{form["country"]} · {form["kenyaCounty"]} County · Monthly turnover: {form["turnoverRange"]} · {selectedPackage?.name} · KSh {selectedPackage?.amount.toLocaleString("en-KE")}</span></div>
        <label className="flex items-start gap-3 font-semibold"><input type="checkbox" className="mt-1 h-5 w-5" checked={agree} onChange={(e) => setAgree(e.target.checked)} />I understand that BNAK provides documentation/registration assistance only and does not guarantee government document issuance. *</label>
      </> : null}

      {error ? <p role="alert" className="text-sm text-destructive">{error}</p> : null}
      <div className="flex flex-wrap gap-3"><Button type="button" variant="outline" onClick={() => setChoosingPackage(true)}>Change package</Button><DiscardRegistrationButton variant="ghost" disabled={busy} onDiscard={discardRegistration} /></div>
      <div className="flex gap-3">
        {step > 0 ? <Button type="button" variant="outline" className="h-12" onClick={() => { setError(""); setStep((current) => current - 1); }}><ChevronLeft /> Back</Button> : null}
        {step < 2 ? <Button type="button" size="lg" className="h-12 flex-1" onClick={nextStep}>Continue <ChevronRight /></Button> : <Button type="submit" size="lg" className="h-14 flex-1" disabled={busy}>{busy ? <Loader2 className="animate-spin" /> : null} Submit EAC application</Button>}
      </div>
    </form>
  </div>;
}

function EacDocuments({ docs, onChange }: { docs: Doc[]; onChange: (docs: Doc[]) => void }) {
  const [kind, setKind] = useState<Doc["kind"]>("passport");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const file = useRef<HTMLInputElement>(null);
  const camera = useRef<HTMLInputElement>(null);
  async function upload(f?: File) {
    if (!f || busy) return; setError("");
    if (docs.length >= 8) { setError("You can add up to 8 documents."); return; }
    if (f.name.length > 150 || !LOAN_FILE_TYPES.includes(f.type) || f.size <= 0 || f.size > LOAN_MAX_FILE_BYTES || !validLoanFileHeader(new Uint8Array(await f.slice(0, 12).arrayBuffer()), f.type)) { setError("Choose a PDF, JPG, PNG or WebP up to 10 MB."); return; }
    setBusy(true);
    try {
      const { data } = await supabase.auth.getUser();
      if (!data.user) throw new Error("Sign in first.");
      const ext = f.type === "application/pdf" ? "pdf" : f.type === "image/jpeg" ? "jpg" : f.type === "image/png" ? "png" : "webp";
      const path = `${data.user.id}/eac/${crypto.randomUUID()}.${ext}`;
      const { error: upErr } = await supabase.storage.from("kyc-docs").upload(path, f, { contentType: f.type });
      if (upErr) throw new Error("Upload failed. Please try again.");
      onChange([...docs, { path, name: f.name, kind }]);
    } catch (err) { setError(err instanceof Error ? err.message : "Upload failed."); } finally { setBusy(false); }
  }
  return <div className="grid gap-3">
    <p className="text-sm text-muted-foreground">Add one or more photos: Passport, National ID, Business Permit, Registration Certificate or others. Files are stored privately and only BNAK reviewers can view them.</p>
    <select aria-label="Document type" value={kind} onChange={(e) => setKind(e.target.value as Doc["kind"])} className={inputClass}>{EAC_DOCUMENT_KINDS.map((k) => <option key={k} value={k}>{EAC_DOCUMENT_LABELS[k]}</option>)}</select>
    <div className="flex flex-wrap gap-3">
      <Button type="button" variant="outline" className="h-12" disabled={busy} onClick={() => camera.current?.click()}><Camera /> Take photo</Button>
      <Button type="button" variant="outline" className="h-12" disabled={busy} onClick={() => file.current?.click()}><FileUp /> Upload file / gallery</Button>
      {busy ? <span role="status" className="flex items-center gap-2 text-sm"><Loader2 className="h-4 w-4 animate-spin" /> Uploading…</span> : null}
    </div>
    <input ref={file} type="file" className="sr-only" aria-label="Upload document" accept="application/pdf,image/jpeg,image/png,image/webp" onChange={(e) => { void upload(e.target.files?.[0]); e.target.value = ""; }} />
    <input ref={camera} type="file" className="sr-only" aria-label="Take document photo" accept="image/jpeg,image/png,image/webp" capture="environment" onChange={(e) => { void upload(e.target.files?.[0]); e.target.value = ""; }} />
    {error ? <p role="alert" className="text-sm text-destructive">{error}</p> : null}
    {docs.map((d) => <div key={d.path} className="flex items-center gap-3 rounded-md border p-3"><FileUp className="h-5 w-5 text-primary" /><div className="min-w-0 flex-1"><p className="break-words text-sm font-medium">{d.name}</p><p className="text-xs text-muted-foreground">{EAC_DOCUMENT_LABELS[d.kind]}</p></div><Button type="button" variant="ghost" size="icon" aria-label={`Remove ${d.name}`} onClick={() => onChange(docs.filter((x) => x.path !== d.path))}><Trash2 /></Button></div>)}
  </div>;
}
