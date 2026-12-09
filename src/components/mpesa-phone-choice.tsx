import { useState } from "react";
import { Loader2, Smartphone } from "lucide-react";
import { Button } from "@/components/ui/button";
import { isKenyanPhone } from "@/lib/form-rules";

/** Lets the payer use their registered M-Pesa number or type another one. */
export function MpesaPhoneChoice({ registeredPhone, busy, disabled, label = "Pay with M-Pesa", onPay }: { registeredPhone?: string | null; busy?: boolean; disabled?: boolean; label?: string; onPay: (phone: string) => void }) {
  const [useOther, setUseOther] = useState(!registeredPhone);
  const [other, setOther] = useState("");
  const [error, setError] = useState("");
  const phone = useOther ? other.trim() : (registeredPhone ?? "");
  function submit() {
    if (!isKenyanPhone(phone)) { setError("Enter a valid Kenyan M-Pesa number, e.g. 0712345678."); return; }
    setError(""); onPay(phone);
  }
  return <div className="mt-4 grid gap-3 rounded-2xl border bg-card p-4 text-left">
    <p className="flex items-center gap-2 font-semibold text-primary"><Smartphone className="h-5 w-5" /> Which number should receive the M-Pesa prompt?</p>
    {registeredPhone ? <label className="flex min-h-12 cursor-pointer items-center gap-3 rounded-xl border p-3 has-[:checked]:border-primary has-[:checked]:bg-secondary">
      <input type="radio" name="mpesa-phone" checked={!useOther} onChange={() => setUseOther(false)} className="h-5 w-5 accent-primary" />
      <span><span className="block text-sm font-semibold">My registered number</span><span className="block text-sm text-muted-foreground">{registeredPhone}</span></span>
    </label> : null}
    <label className="flex min-h-12 cursor-pointer items-center gap-3 rounded-xl border p-3 has-[:checked]:border-primary has-[:checked]:bg-secondary">
      <input type="radio" name="mpesa-phone" checked={useOther} onChange={() => setUseOther(true)} className="h-5 w-5 accent-primary" />
      <span className="text-sm font-semibold">Another M-Pesa number</span>
    </label>
    {useOther ? <input aria-label="Other M-Pesa number" className="w-full rounded-xl border bg-background px-4 py-3 text-base focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary" type="tel" inputMode="tel" autoComplete="tel" placeholder="07XX XXX XXX" value={other} onChange={(event) => setOther(event.target.value)} /> : null}
    {error ? <p role="alert" className="text-sm text-destructive">{error}</p> : null}
    <Button type="button" size="lg" className="h-12" disabled={busy || disabled} onClick={submit}>{busy ? <Loader2 className="animate-spin" /> : null}{label}</Button>
  </div>;
}
