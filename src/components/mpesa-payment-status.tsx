import { useEffect, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { CheckCircle2, Loader2, RotateCcw, Smartphone, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { MpesaPhoneChoice } from "@/components/mpesa-phone-choice";
import { getMpesaPaymentStatus } from "@/lib/mpesa.functions";
import { MPESA_PAYMENT_STATUSES, type MpesaPaymentSession, type MpesaPaymentStatus } from "@/lib/mpesa-rules";

/** Result of a retry: a new session, or an error message to show. */
export type MpesaRetry = (phone: string) => Promise<MpesaPaymentSession | string>;

export function MpesaPaymentStatusPanel({ session: initialSession, purpose, reference, onPaid, onRetry, phone }: { session: MpesaPaymentSession; purpose: "membership" | "event" | "eac" | "monday" | "partner" | "kazi"; reference: string; onPaid?: (receipt: string | null) => void; onRetry?: MpesaRetry; phone?: string | null }) {
  const [session, setSession] = useState(initialSession);
  useEffect(() => { setSession(initialSession); }, [initialSession]);
  const [lastPhone, setLastPhone] = useState(phone ?? "");
  const [changing, setChanging] = useState(false);
  const [retrying, setRetrying] = useState(false);
  const [retryError, setRetryError] = useState("");
  const [stalled, setStalled] = useState(false);
  const check = useServerFn(getMpesaPaymentStatus);
  const [status, setStatus] = useState<MpesaPaymentStatus>("pending");
  const [receipt, setReceipt] = useState<string | null>(null);
  const [amount, setAmount] = useState<number | null>(null);
  const [message, setMessage] = useState("Check your phone and enter your M-Pesa PIN.");
  const attempts = useRef(0);
  const onPaidRef = useRef(onPaid);
  useEffect(() => { onPaidRef.current = onPaid; }, [onPaid]);

  useEffect(() => {
    let active = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    attempts.current = 0;
    setStatus("pending"); setReceipt(null); setStalled(false);
    setMessage("Check your phone and enter your M-Pesa PIN.");
    const poll = async () => {
      try {
        const result = await check({ data: session });
        if (!active) return;
        if (result.ok) {
          const nextStatus = MPESA_PAYMENT_STATUSES.find((candidate) => candidate === result.status);
          if (!nextStatus) return;
          setStatus(nextStatus);
          setReceipt(result.receipt);
          setAmount(result.amount);
          if (nextStatus === "paid") {
            setMessage(purpose === "membership" ? "Payment confirmed. Your membership is active. Preparing your Welcome to BNAK screen…" : purpose === "eac" ? "Payment confirmed. BNAK will now review your EAC application and contact you." : purpose === "monday" ? "Payment confirmed. Your Biashara Monday materials are now in your library." : purpose === "partner" ? "Payment confirmed. Welcome, BNAK Partner! Your partner poster is ready to download." : purpose === "kazi" ? "Payment confirmed. Your KAZI subscription is active for the new monthly period." : "Payment confirmed. Your event registration is now confirmed.");
            onPaidRef.current?.(result.receipt);
            return;
          }
          if (["failed", "cancelled", "timeout"].includes(nextStatus)) {
            setMessage(nextStatus === "cancelled" ? "The M-Pesa request was cancelled. No payment was confirmed." : nextStatus === "timeout" ? "The M-Pesa request timed out. No payment was confirmed." : "The M-Pesa payment did not complete. No payment was confirmed.");
            return;
          }
        }
      } catch {
        if (!active) return;
      }
      attempts.current += 1;
      if (attempts.current < 45) timer = setTimeout(() => void poll(), 4000);
      else { setStalled(true); setMessage("Payment is still pending. If you completed it, allow a little time for confirmation or contact BNAK with your reference."); }
    };
    void poll();
    return () => { active = false; if (timer) clearTimeout(timer); };
  }, [check, purpose, session]);

  const terminal = status === "paid" || status === "failed" || status === "cancelled" || status === "timeout";
  const canRetry = !!onRetry && status !== "paid" && (terminal || stalled);
  async function retry(nextPhone: string) {
    if (!onRetry || retrying) return;
    setRetrying(true); setRetryError("");
    try {
      const result = await onRetry(nextPhone);
      if (typeof result === "string") setRetryError(result);
      else { setLastPhone(nextPhone); setChanging(false); setSession(result); }
    } catch { setRetryError("The M-Pesa prompt could not be started. No payment has been confirmed."); }
    finally { setRetrying(false); }
  }
  return (
    <div role="status" aria-live="polite" className="mt-5 rounded-2xl border border-primary/30 bg-secondary p-5 text-left">
      <div className="flex items-start gap-3">
        {status === "paid" ? <CheckCircle2 className="mt-0.5 h-6 w-6 shrink-0 text-brand-green" /> : terminal ? <XCircle className="mt-0.5 h-6 w-6 shrink-0 text-destructive" /> : <Smartphone className="mt-0.5 h-6 w-6 shrink-0 text-primary" />}
        <div className="min-w-0 flex-1">
          <p className="font-display text-xl font-bold text-primary">{status === "paid" ? "M-Pesa payment received" : status === "cancelled" ? "M-Pesa prompt cancelled" : terminal ? "Payment not completed" : "Complete payment on your phone"}</p>
          <p className="mt-1 text-sm text-muted-foreground">{message}</p>
          {amount !== null ? <p className="mt-2 text-sm font-semibold">Amount: KSh {amount.toLocaleString("en-KE")}</p> : null}
          {receipt ? <p className="mt-1 break-words text-sm"><strong>M-Pesa receipt:</strong> {receipt}</p> : null}
          <p className="mt-2 break-words text-xs text-muted-foreground">BNAK reference: {reference}</p>
          {!terminal && !stalled ? <p className="mt-3 inline-flex items-center gap-2 text-xs font-semibold text-primary"><Loader2 className="h-4 w-4 animate-spin" /> Waiting for M-Pesa confirmation…</p> : null}
        </div>
      </div>
      {canRetry ? <div className="mt-4 grid gap-2 sm:grid-cols-2">
        <Button type="button" className="h-12" disabled={retrying || !lastPhone} onClick={() => void retry(lastPhone)}>{retrying && !changing ? <Loader2 className="animate-spin" /> : <RotateCcw />} RETRY PAYMENT</Button>
        <Button type="button" variant="outline" className="h-12" disabled={retrying} onClick={() => setChanging((value) => !value)}><Smartphone /> CHANGE NUMBER</Button>
      </div> : null}
      {canRetry && changing ? <MpesaPhoneChoice registeredPhone={phone ?? null} busy={retrying} label="Send prompt to this number" onPay={(next) => void retry(next)} /> : null}
      {retryError ? <p role="alert" className="mt-2 text-sm text-destructive">{retryError}</p> : null}
      {canRetry ? <p className="mt-2 text-xs text-muted-foreground">Your registration is saved — retrying will not create a new application or charge you twice.</p> : null}
    </div>
  );
}
