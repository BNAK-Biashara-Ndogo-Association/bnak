import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Button } from "@/components/ui/button";
import { checkReferralCode } from "@/lib/referrals.functions";
import { captureReferralFromUrl, normalizeReferral, storedReferral } from "@/lib/referral-rules";

export function ReferralField({ value, onChange, onChoice, error }: { value: string; onChange: (value: string) => void; onChoice?: (yes: boolean) => void; error?: string | undefined }) {
  const check = useServerFn(checkReferralCode);
  const [yes, setYes] = useState(Boolean(value));
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    captureReferralFromUrl();
    const saved = storedReferral();
    if (!value && saved) { setYes(true); onChoice?.(true); onChange(saved); }
  }, []);
  useEffect(() => { if (value) setYes(true); }, [value]);
  return <fieldset className="grid gap-3 border-t pt-4">
    <legend className="font-semibold">Referred by a BNAK member?</legend>
    <div className="flex gap-2" role="group" aria-label="Referred by a BNAK member?">
      {[true, false].map((choice) => <Button key={String(choice)} type="button" variant={yes === choice ? "default" : "outline"} aria-pressed={yes === choice} onClick={() => { setYes(choice); onChoice?.(choice); setMessage(""); onChange(choice ? value : ""); }}>{choice ? "Yes" : "No"}</Button>)}
    </div>
    {yes ? <>
      <label className="text-sm font-semibold">Referrer's Membership Number *<input required aria-label="Referrer's Membership Number" className="mt-1.5 min-h-11 w-full rounded-lg border bg-background px-3 py-2 font-mono uppercase" maxLength={40} value={value} placeholder="BNAK-M000123" onChange={(e) => { onChange(normalizeReferral(e.target.value)); setMessage(""); }} /></label>
      <Button type="button" variant="outline" disabled={busy || !value} onClick={async () => { setBusy(true); try { const result = await check({ data: { code: value } }); setMessage(result.valid ? "Active member number confirmed." : "This is not an active BNAK member number. Check it or choose No."); } catch { setMessage("The number could not be checked. Please try again."); } finally { setBusy(false); } }}>{busy ? "Checking…" : "Check membership number"}</Button>
    </> : null}
    {message || error ? <p role="status" className="text-sm text-muted-foreground">{error || message}</p> : null}
  </fieldset>;
}