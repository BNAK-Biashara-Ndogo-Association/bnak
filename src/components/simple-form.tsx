import { Check, Loader2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import type { FieldErrors } from "@/lib/form-rules";
import { Button } from "@/components/ui/button";

export type FormFieldDef = {
  name: string;
  label: string;
  type?: "text" | "tel" | "email" | "number" | "select" | "textarea";
  options?: readonly (string | { value: string; label: string })[];
  placeholder?: string;
  full?: boolean;
  showWhen?: (values: Record<string, string>) => boolean;
};

const fieldClass =
  "w-full rounded-lg border bg-background px-4 py-3 text-sm outline-none transition-colors focus:border-primary focus:ring-2 focus:ring-ring/40";

export function SimpleForm({
  fields,
  submitLabel,
  validate,
  submit,
  successTitle,
  successBody,
}: {
  fields: FormFieldDef[];
  submitLabel: string;
  validate: (v: Record<string, string>) => { ok: boolean; errors: FieldErrors };
  submit: (v: Record<string, string>) => Promise<{ ok: true; id: string } | { ok: false; errors: FieldErrors }>;
  successTitle: string;
  successBody: string;
}) {
  const [values, setValues] = useState<Record<string, string>>(() =>
    Object.fromEntries([...fields.map((f) => [f.name, ""]), ["companyWebsite", ""]]),
  );
  const [errors, setErrors] = useState<FieldErrors>({});
  const [busy, setBusy] = useState(false);
  const [ref, setRef] = useState<string | null>(null);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    const local = validate(values);
    if (!local.ok) {
      setErrors(local.errors);
      toast.error("Check the highlighted fields");
      return;
    }
    setBusy(true);
    const res = await submit(values);
    setBusy(false);
    if (res.ok) {
      setRef(res.id);
      toast.success("Application received");
    } else {
      setErrors(res.errors);
      toast.error("Could not send");
    }
  }

  if (ref) {
    return (
      <div className="rounded-2xl border bg-card p-8">
        <div className="flex h-12 w-12 items-center justify-center rounded-full bg-primary text-primary-foreground">
          <Check className="h-6 w-6" />
        </div>
        <h2 className="mt-4 font-display text-2xl font-extrabold text-primary">{successTitle}</h2>
        <p className="mt-2 text-sm text-muted-foreground">{successBody}</p>
        <p className="mt-4 rounded-lg bg-secondary px-4 py-3 text-sm">
          Reference: <span className="font-mono font-semibold text-primary">{ref.slice(0, 8).toUpperCase()}</span>
        </p>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} noValidate className="rounded-2xl border bg-card p-6 md:p-8">
      <div className="absolute -left-[9999px] h-0 w-0 overflow-hidden" aria-hidden="true">
        <input tabIndex={-1} autoComplete="off" value={values["companyWebsite"] ?? ""} onChange={(e) => setValues((v) => ({ ...v, companyWebsite: e.target.value }))} />
      </div>
      <div className="grid gap-5 md:grid-cols-2">
        {fields.filter((f) => !f.showWhen || f.showWhen(values)).map((f) => {
          const err = errors[f.name];
          const common = {
            id: f.name,
            name: f.name,
            className: fieldClass,
            value: values[f.name] ?? "",
            onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
              const val = e.target.value;
              setValues((v) => ({ ...v, [f.name]: val }));
            },
          };
          return (
            <div key={f.name} className={f.full || f.type === "textarea" ? "md:col-span-2" : ""}>
              <label htmlFor={f.name} className="mb-1.5 block text-sm font-semibold">{f.label}</label>
              {f.type === "select" ? (
                <select {...common}>
                  <option value="">Choose</option>
                  {f.options?.map((option) => {
                    const o = typeof option === "string" ? { value: option, label: option } : option;
                    return <option key={o.value} value={o.value}>{o.label}</option>;
                  })}
                </select>
              ) : f.type === "textarea" ? (
                <textarea rows={4} placeholder={f.placeholder} {...common} />
              ) : (
                <input type={f.type ?? "text"} inputMode={f.type === "number" ? "numeric" : undefined} placeholder={f.placeholder} {...common} />
              )}
              {err ? <p className="mt-1.5 text-xs font-medium text-destructive">{err}</p> : null}
            </div>
          );
        })}
      </div>
      {errors["form"] ? <p className="mt-5 rounded-lg bg-destructive/10 px-4 py-3 text-sm text-destructive">{errors["form"]}</p> : null}
      <Button type="submit" disabled={busy} className="mt-7 h-auto w-full rounded-full bg-accent px-6 py-3.5 font-semibold text-accent-foreground sm:w-auto">
        {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
        {busy ? "Sending…" : submitLabel}
      </Button>
    </form>
  );
}
