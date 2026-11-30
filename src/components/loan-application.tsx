import { Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { ArrowLeft, ArrowRight, BriefcaseBusiness, CheckCircle2, ClipboardCheck, FileText, Landmark, Loader2, ShieldCheck, UserRound } from "lucide-react";
import { useAccount } from "@/components/account-context";
import { LoanDocuments } from "@/components/loan-documents";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { supabase } from "@/integrations/supabase/client";
import { formatIssues, type FieldErrors } from "@/lib/form-rules";
import { professionalLoanSchema, type LoanDocument } from "@/lib/loan-rules";
import { BUSINESS_CATEGORIES, COUNTIES } from "@/lib/site-data";
import { getLoanReceipt, submitLoanApplication } from "@/lib/site-forms.functions";

const EMPTY = { fullName: "", email: "", phone: "", memberNumber: "", idNumber: "", businessName: "", businessType: "", county: "", constituency: "", ward: "", estate: "", yearsOperating: "", monthlySales: "", monthlyExpenses: "", amount: "", purpose: "", months: "", repaymentSource: "", existingMonthlyRepayments: "" };
type FieldName = keyof typeof EMPTY;
function Group({ title, Icon, children }: { title: string; Icon: typeof UserRound; children: ReactNode }) {
  return <section className="border-b pb-8 last:border-0"><h2 className="mb-5 flex items-center gap-3 font-display text-xl font-bold text-primary"><Icon className="h-5 w-5 shrink-0" />{title}</h2>{children}</section>;
}
const money = (amount: number) => `KSh ${amount.toLocaleString("en-KE")}`;

export function LoanApplication() {
  const { user, loading } = useAccount();
  const send = useServerFn(submitLoanApplication);
  const readReceipt = useServerFn(getLoanReceipt);
  const [values, setValues] = useState(EMPTY);
  const [submissionId, setSubmissionId] = useState("");
  const [documents, setDocuments] = useState<LoanDocument[]>([]);
  const [consent, setConsent] = useState(false);
  const [declaration, setDeclaration] = useState(false);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [review, setReview] = useState(false);
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [receipt, setReceipt] = useState<Awaited<ReturnType<typeof readReceipt>>>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const topRef = useRef<HTMLDivElement>(null);
  const inFlight = useRef(false);
  useEffect(() => {
    let cancelled = false;
    setValues({ ...EMPTY, email: user?.email ?? "" });
    setSubmissionId(crypto.randomUUID()); setDocuments([]); setConsent(false); setDeclaration(false); setReview(false); setReceipt(null); setErrors({});
    if (user) void supabase.from("profiles").select("full_name, phone, bnak_member_number").eq("id", user.id).maybeSingle().then(({ data }) => {
      if (cancelled || !data) return;
      setValues((v) => ({ ...v, fullName: data.full_name, phone: data.phone, memberNumber: data.bnak_member_number ?? "" }));
    });
    return () => { cancelled = true; };
  }, [user?.id]);
  const set = (key: FieldName, value: string) => { setValues((v) => ({ ...v, [key]: value })); setErrors((e) => ({ ...e, [key]: "" })); };
  const errorFor = (key: string) => errors[key] ? <p id={`${key}-error`} role="alert" className="mt-1 text-sm text-destructive">{errors[key]}</p> : null;
  function field(key: FieldName, label: string, opts: { type?: string; optional?: boolean; options?: string[]; max?: number; min?: number; limit?: number; hint?: string } = {}) {
    const props = { id: key, name: key, value: values[key], required: !opts.optional, "aria-invalid": Boolean(errors[key]), "aria-describedby": errors[key] ? `${key}-error` : undefined };
    return <div className="min-w-0"><label htmlFor={key} className="mb-2 block text-sm font-semibold">{label} {opts.optional ? <span className="font-normal text-muted-foreground">(optional)</span> : <span className="text-accent">*</span>}</label>
      {opts.options ? <select {...props} className="h-12 w-full rounded-md border bg-background px-3 text-base focus-visible:outline-ring" onChange={(e) => set(key, e.target.value)}><option value="">Choose…</option>{opts.options.map((o) => <option key={o} value={o}>{o}</option>)}</select>
        : <Input {...props} type={opts.type ?? "text"} className="h-12 bg-background text-base md:text-base" min={opts.min} max={opts.max} maxLength={opts.limit ?? 120} step={opts.type === "number" ? key === "months" ? "1" : "0.01" : undefined} onChange={(e) => set(key, e.target.value)} />}
      {opts.hint ? <p className="mt-1 text-xs text-muted-foreground">{opts.hint}</p> : null}{errorFor(key)}</div>;
  }
  function validate() {
    const result = professionalLoanSchema.safeParse({ ...values, submissionId, documents, consent, declaration });
    if (!result.success) {
      const issues = formatIssues(result.error); setErrors(issues);
      const first = Object.keys(issues)[0];
      if (first) formRef.current?.querySelector<HTMLElement>(`[name="${first}"]`)?.focus();
      return null;
    }
    setErrors({}); return result.data;
  }
  async function submit() {
    if (inFlight.current) return;
    const data = validate(); if (!data) { setReview(false); return; }
    inFlight.current = true; setBusy(true);
    try {
      const result = await send({ data });
      if (!result.ok) { setErrors(result.errors); setReview(false); return; }
      const saved = await readReceipt({ data: result.id });
      if (!saved) throw new Error("Receipt unavailable");
      setReceipt(saved); topRef.current?.scrollIntoView({ block: "start" });
    } catch { setErrors({ form: "We could not confirm your application. Please retry; an already-saved application will keep the same reference." }); }
    finally { inFlight.current = false; setBusy(false); }
  }
  if (loading) return <div role="status" className="flex justify-center py-12"><Loader2 className="animate-spin text-primary" aria-label="Loading account" /></div>;
  if (!user) return <section className="mx-auto max-w-xl px-5 py-10"><h2 className="font-display text-2xl font-bold text-primary">Apply securely with your BNAK account</h2><p className="mt-3 text-muted-foreground">Sign in or create an account to protect your financial details and supporting documents.</p><Button asChild size="lg" className="mt-6"><Link to="/auth">Sign in / Create account <ArrowRight /></Link></Button></section>;
  return <div ref={topRef} className="mx-auto max-w-4xl scroll-mt-28 px-5 py-8 md:py-12">
    {receipt ? <section role="status" className="space-y-5"><CheckCircle2 className="h-12 w-12 text-primary" /><h2 className="font-display text-3xl font-bold text-primary">Loan application received</h2><p>Your application has been saved for review. This is not a loan approval or a promise of funding.</p><div className="rounded-md border bg-secondary p-5"><p className="text-sm font-semibold">Application reference</p><p className="mt-2 break-all font-mono text-base font-bold text-primary">{receipt.application_reference}</p><p className="mt-3 text-sm">Keep this reference when contacting BNAK.</p></div><dl className="grid gap-4 sm:grid-cols-2">{[["Applicant", receipt.full_name], ["Business", receipt.business_name], ["Requested amount", money(receipt.amount)], ["Requested term", `${receipt.months} months`], ["Status", "Awaiting review"], ["Submitted", new Date(receipt.created_at).toLocaleDateString("en-KE")]].map(([label, value]) => <div key={label}><dt className="text-sm text-muted-foreground">{label}</dt><dd className="break-words font-semibold">{value}</dd></div>)}</dl><p className="text-sm text-muted-foreground">BNAK will review your application and contact you about any further documents or lender requirements. Interest, charges and final repayment terms are set by the lender.</p><Button asChild variant="outline"><Link to="/contact">Contact BNAK</Link></Button></section>
    : <>
      <ol className="mb-8 grid grid-cols-2 gap-3" aria-label="Application progress">{["Application details", "Review & submit"].map((label, i) => <li key={label} aria-current={review === (i === 1) ? "step" : undefined} className={`border-b-2 pb-3 text-sm font-semibold ${review === (i === 1) ? "border-primary text-primary" : "text-muted-foreground"}`}>{i + 1}. {label}</li>)}</ol>
      {errors["form"] ? <p role="alert" className="mb-5 rounded-md border border-destructive p-4 text-sm text-destructive">{errors["form"]}</p> : null}
      {review ? <section className="space-y-7"><h2 className="flex items-center gap-3 font-display text-2xl font-bold text-primary"><ClipboardCheck /> Review your application</h2>
        {[
          { title: "Applicant details", rows: [["Full name", values.fullName], ["Email", values.email], ["Phone", values.phone], ["National ID", `Ending ${values.idNumber.slice(-4)}`], ["Member number", values.memberNumber || "Not provided"]] },
          { title: "Business details", rows: [["Business", values.businessName], ["Category", values.businessType], ["Location", [values.county, values.constituency, values.ward, values.estate].join(", ")], ["Years operating", values.yearsOperating], ["Monthly sales", money(Number(values.monthlySales))], ["Monthly expenses", money(Number(values.monthlyExpenses))]] },
          { title: "Loan amount and purpose", rows: [["Requested amount", money(Number(values.amount))], ["Purpose", values.purpose]] },
          { title: "Repayment details", rows: [["Requested term", `${values.months} months`], ["Repayment source", values.repaymentSource], ["Existing monthly repayments", money(Number(values.existingMonthlyRepayments))]] },
          { title: "Supporting documents", rows: documents.length ? documents.map((d) => [d.kind, d.name]) : [["Documents", "None added; lender may request these later"]] },
          { title: "Consent / declaration", rows: [["Consent", "Agreed to assessment and sharing with prospective lenders"], ["Declaration", "Information confirmed as true and complete"]] },
        ].map((group) => <div key={group.title} className="border-b pb-5"><h3 className="mb-3 font-sans text-base font-bold text-primary">{group.title}</h3><dl className="space-y-3">{group.rows.map(([label, value], i) => <div key={`${label}-${i}`} className="grid gap-1 sm:grid-cols-[12rem_1fr]"><dt className="text-sm text-muted-foreground">{label}</dt><dd className="min-w-0 break-words text-sm font-medium">{value}</dd></div>)}</dl></div>)}
        <p className="text-sm text-muted-foreground">Submitting requests an assessment only. Approval, rates, fees, security and repayment schedules remain subject to the lender’s checks and written offer.</p>
        <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-between"><Button variant="outline" className="h-12" disabled={busy} onClick={() => { setReview(false); topRef.current?.scrollIntoView(); }}><ArrowLeft /> Edit application</Button><Button className="h-12" disabled={busy} onClick={() => void submit()}>{busy ? <Loader2 className="animate-spin" /> : <ShieldCheck />} {busy ? "Submitting…" : "Submit loan application"}</Button></div>
      </section> : <form ref={formRef} noValidate className="space-y-8" onSubmit={(e) => { e.preventDefault(); if (validate()) { setReview(true); topRef.current?.scrollIntoView(); } }}>
        <p className="text-sm text-muted-foreground">Fields marked <span className="text-accent">*</span> are required. Use your current business figures; enter 0 where applicable.</p>
        <Group title="Applicant details" Icon={UserRound}><div className="grid gap-5 sm:grid-cols-2">{field("fullName", "Full name", { limit: 100 })}{field("email", "Email", { type: "email", limit: 255 })}{field("phone", "Mobile phone", { type: "tel", limit: 20 })}{field("idNumber", "National ID number", { limit: 9 })}{field("memberNumber", "BNAK member number", { optional: true, limit: 30, hint: "Example: BNAK-M000001" })}</div></Group>
        <Group title="Business details" Icon={BriefcaseBusiness}><div className="grid gap-5 sm:grid-cols-2">{field("businessName", "Business / trading name")}{field("businessType", "Business category", { options: BUSINESS_CATEGORIES.map((c) => c.name) })}{field("county", "County", { options: COUNTIES })}{field("constituency", "Constituency", { limit: 80 })}{field("ward", "Ward", { limit: 80 })}{field("estate", "Estate / village / market")}{field("yearsOperating", "Years in operation", { type: "number", min: 0, max: 100 })}{field("monthlySales", "Average monthly sales (KSh)", { type: "number", min: 0, max: 100_000_000 })}{field("monthlyExpenses", "Average monthly expenses (KSh)", { type: "number", min: 0, max: 100_000_000 })}</div></Group>
        <Group title="Loan amount and purpose" Icon={Landmark}><div className="grid gap-5 sm:grid-cols-2">{field("amount", "Requested amount (KSh)", { type: "number", min: 1000, max: 10_000_000, hint: "KSh 1,000–10,000,000; subject to lender assessment." })}<div className="sm:col-span-2"><label htmlFor="purpose" className="mb-2 block text-sm font-semibold">Loan purpose <span className="text-accent">*</span></label><textarea id="purpose" name="purpose" rows={4} maxLength={1000} required value={values.purpose} onChange={(e) => set("purpose", e.target.value)} aria-invalid={Boolean(errors["purpose"])} aria-describedby={errors["purpose"] ? "purpose-error" : undefined} className="w-full rounded-md border bg-background p-3 text-base focus-visible:outline-ring" placeholder="Describe what you will fund and how it will help your business." />{errorFor("purpose")}</div></div></Group>
        <Group title="Repayment details" Icon={ClipboardCheck}><div className="grid gap-5 sm:grid-cols-2">{field("months", "Requested repayment term (months)", { type: "number", min: 1, max: 60 })}{field("repaymentSource", "Main repayment source", { hint: "For example, sales from your business." })}{field("existingMonthlyRepayments", "Existing monthly loan repayments (KSh)", { type: "number", min: 0, max: 100_000_000, hint: "Enter 0 if you have no current loan repayments." })}</div><p className="mt-4 text-sm text-muted-foreground">Your lender will confirm the interest rate, charges and repayment schedule. No estimated instalment is shown before a lender offer.</p></Group>
        <Group title="Consent / declaration" Icon={ShieldCheck}><div className="space-y-5"><div><label className="flex cursor-pointer items-start gap-3"><Checkbox name="consent" checked={consent} onCheckedChange={(checked) => { setConsent(checked === true); setErrors((e) => ({ ...e, consent: "" })); }} className="mt-1 h-5 w-5" /><span className="text-sm leading-6">I consent to BNAK collecting and reviewing my application and supporting documents, contacting me about it, and sharing them with prospective lenders for this loan assessment. <span className="text-accent">*</span></span></label>{errorFor("consent")}</div><div><label className="flex cursor-pointer items-start gap-3"><Checkbox name="declaration" checked={declaration} onCheckedChange={(checked) => { setDeclaration(checked === true); setErrors((e) => ({ ...e, declaration: "" })); }} className="mt-1 h-5 w-5" /><span className="text-sm leading-6">I declare that the information and documents provided are true and complete, and understand that submission does not guarantee a loan or activate funding. <span className="text-accent">*</span></span></label>{errorFor("declaration")}</div></div></Group>
        <Button type="submit" className="h-12 w-full sm:w-auto" disabled={uploading}>Review application <ArrowRight /></Button>
      </form>}
    </>}
  </div>;
}
