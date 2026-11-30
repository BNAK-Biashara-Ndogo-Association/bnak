import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { CheckCircle2, Circle, Loader2, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { generateLoanReadiness } from "@/lib/loan-readiness.functions";
import { readinessInputSchema, type Checklist } from "@/lib/loan-readiness-rules";

export const Route = createFileRoute("/_authenticated/member/loan-readiness")({
  staticData: { sitemap: false },
  head: () => ({
    meta: [
      { title: "Loan Readiness Checklist — BNAK" },
      { name: "description", content: "Get a personalised AI checklist to prepare your business loan application with BNAK." },
      { property: "og:title", content: "Loan Readiness Checklist — BNAK" },
      { property: "og:description", content: "Personalised loan-application readiness checklist for Kenyan small businesses." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: LoanReadinessPage,
});

const fields = [
  ["businessName", "Business name", "text"], ["businessType", "Type of business", "text"], ["county", "County", "text"],
  ["yearsOperating", "Years operating", "number"], ["monthlySales", "Average monthly sales (KSh)", "number"],
  ["loanAmount", "Loan amount needed (KSh)", "number"], ["repaymentMonths", "Repayment period (months)", "number"],
] as const;

function LoanReadinessPage() {
  const generate = useServerFn(generateLoanReadiness);
  const [form, setForm] = useState<Record<string, string>>({});
  const [flags, setFlags] = useState({ isRegistered: false, hasMpesaRecords: false });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<Checklist | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    const parsed = readinessInputSchema.safeParse({ ...form, ...flags });
    if (!parsed.success) { setError(parsed.error.issues[0]?.message ?? "Check your details"); return; }
    setLoading(true); setResult(null);
    try {
      const res = await generate({ data: parsed.data });
      if (res.error) setError(res.error); else if (res.checklist) setResult(res.checklist);
    } catch { setError("We couldn't generate your checklist. Please try again."); }
    finally { setLoading(false); }
  }

  return (
    <div className="mx-auto grid max-w-3xl gap-6 px-4 py-8">
      <header>
        <h1 className="flex items-center gap-2 font-display text-3xl font-bold text-primary"><Sparkles /> Loan readiness checklist</h1>
        <p className="mt-2 text-muted-foreground">Tell us about your business and loan needs. We'll prepare a personalised checklist before you apply.</p>
      </header>
      <form onSubmit={submit} className="grid gap-4 rounded-xl border bg-card p-4 sm:grid-cols-2">
        {fields.map(([key, label, type]) => (
          <div key={key} className="grid gap-1.5">
            <Label htmlFor={key}>{label}</Label>
            <Input id={key} type={type} inputMode={type === "number" ? "numeric" : undefined} value={form[key] ?? ""} onChange={(e) => setForm({ ...form, [key]: e.target.value })} required />
          </div>
        ))}
        <div className="grid gap-1.5 sm:col-span-2">
          <Label htmlFor="loanPurpose">What will the loan be used for?</Label>
          <Textarea id="loanPurpose" value={form["loanPurpose"] ?? ""} onChange={(e) => setForm({ ...form, loanPurpose: e.target.value })} required />
        </div>
        {([["isRegistered", "Business is registered (certificate available)"], ["hasMpesaRecords", "I have 6+ months of M-Pesa or bank statements"]] as const).map(([k, label]) => (
          <label key={k} className="flex items-center gap-2 text-sm sm:col-span-2">
            <input type="checkbox" className="size-5 accent-primary" checked={flags[k]} onChange={(e) => setFlags({ ...flags, [k]: e.target.checked })} /> {label}
          </label>
        ))}
        {error ? <p role="alert" className="text-sm font-medium text-destructive sm:col-span-2">{error}</p> : null}
        <Button type="submit" size="lg" disabled={loading} className="sm:col-span-2">
          {loading ? <><Loader2 className="animate-spin" /> Preparing your checklist…</> : "Generate my checklist"}
        </Button>
      </form>
      {result ? (
        <section aria-label="Your checklist" className="grid gap-4 rounded-xl border bg-card p-4">
          <div className="flex items-center justify-between gap-3">
            <h2 className="font-display text-xl font-bold text-primary">Your readiness</h2>
            <span className="rounded-full bg-secondary px-3 py-1 text-lg font-bold text-primary">{Math.round(result.readinessScore)}%</span>
          </div>
          <p className="text-sm">{result.summary}</p>
          <ul className="grid gap-2">
            {result.items.map((item) => (
              <li key={item.title} className="flex gap-3 rounded-lg bg-secondary p-3">
                {item.done ? <CheckCircle2 className="mt-0.5 shrink-0 text-accent" /> : <Circle className="mt-0.5 shrink-0 text-muted-foreground" />}
                <div><p className="font-semibold">{item.title} <span className="text-xs uppercase text-muted-foreground">· {item.priority}</span></p><p className="text-sm text-muted-foreground">{item.detail}</p></div>
              </li>
            ))}
          </ul>
          <div><h3 className="font-semibold">Next steps</h3><ol className="ml-5 list-decimal text-sm">{result.nextSteps.map((s) => <li key={s}>{s}</li>)}</ol></div>
          <p className="text-xs text-muted-foreground">This is guidance only and does not guarantee loan approval.</p>
          <Button asChild size="lg"><Link to="/loans">Start my loan application</Link></Button>
        </section>
      ) : null}
    </div>
  );
}
