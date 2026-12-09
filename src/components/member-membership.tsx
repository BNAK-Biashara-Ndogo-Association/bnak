import { useCallback, useEffect, useState, type FormEvent } from "react";
import { useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { ArrowRight, BellRing, ChevronDown, ClipboardList, Download, Loader2, Lock, Pencil } from "lucide-react";
import { toast } from "sonner";

import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";
import { Button } from "@/components/ui/button";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { MembershipCard } from "@/components/membership-card";
import { MembershipDiscountField } from "@/components/membership-discount-field";
import { MpesaPaymentStatusPanel } from "@/components/mpesa-payment-status";
import { discardMembershipApplication, startMembershipAddOnPayment, startMembershipMpesaPayment } from "@/lib/mpesa.functions";
import { COORDINATOR_FEE, upgradeOptions } from "@/lib/membership-upgrade";
import { membershipDiscount } from "@/lib/membership-discount";
import type { MpesaPaymentSession } from "@/lib/mpesa-rules";
import { BUSINESS_TYPES, COUNTIES, getMembershipTier } from "@/lib/site-data";
import { createMembershipCard, createMembershipCertificate, downloadCertificate, downloadMembershipCard } from "@/lib/membership-certificate";
import { daysUntilExpiry, MEMBERSHIP_STATUS_LABEL, membershipBenefitsUnlocked, membershipStatus, type MembershipStatus } from "@/lib/membership-status";
import { membershipApplicationPaymentAction, primaryMembershipApplication } from "@/lib/membership-application-rules";
import { clearDraft, loadDraft } from "@/lib/registration-draft";

type Row = Pick<Tables<"membership_applications">, "id" | "membership_type" | "status" | "payment_status" | "created_at" | "membership_expires_at" | "full_name" | "id_number" | "business_name" | "business_type" | "county" | "constituency" | "ward" | "estate" | "phone" | "email" | "is_coordinator" | "coordinator_expires_at" | "turnover_range">;
type Profile = { full_name: string; phone: string; bnak_member_number: string | null };

const inputClass = "mt-1.5 w-full rounded-xl border bg-background px-4 py-3 text-base focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary";
const fmt = (d: string) => new Intl.DateTimeFormat("en-KE", { dateStyle: "medium" }).format(new Date(d));
const tone: Record<MembershipStatus, string> = {
  ACTIVE: "bg-brand-green text-primary-foreground", EXPIRING_SOON: "bg-accent text-accent-foreground",
  EXPIRED: "bg-destructive text-destructive-foreground", PENDING_RENEWAL: "bg-primary text-primary-foreground", PENDING: "bg-secondary text-primary",
};

export function MemberMembershipPanel({ userId, profile, onContinueRegistration }: { userId: string; profile: Profile | null; onContinueRegistration?: (() => void | Promise<void>) | undefined }) {
  const navigate = useNavigate();
  const startPayment = useServerFn(startMembershipMpesaPayment);
  const startAddOn = useServerFn(startMembershipAddOnPayment);
  const discardApplication = useServerFn(discardMembershipApplication);
  const [rows, setRows] = useState<Row[]>([]);
  const [loadState, setLoadState] = useState<"loading" | "ready" | "failed">("loading");
  const [phones, setPhones] = useState<Record<string, string>>({});
  const [discountCodes, setDiscountCodes] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState("");
  const [notice, setNotice] = useState("");
  const [session, setSession] = useState<{ id: string; s: MpesaPaymentSession; discountCode?: string } | null>(null);
  const [editing, setEditing] = useState(false);
  const [credentialBusy, setCredentialBusy] = useState<"certificate" | "card" | null>(null);

  const load = useCallback(async () => {
    setLoadState("loading");
    try {
      const { data, error } = await supabase.from("membership_applications")
        .select("id,membership_type,status,payment_status,created_at,membership_expires_at,full_name,id_number,business_name,business_type,county,constituency,ward,estate,phone,email,is_coordinator,coordinator_expires_at,turnover_range")
        .eq("user_id", userId).order("created_at", { ascending: false });
      if (error) throw error;
      setRows(data ?? []);
      setLoadState("ready");
    } catch {
      setLoadState("failed");
    }
  }, [userId]);
  useEffect(() => { void load(); }, [load]);

  async function discard(id: string) {
    if (busy) return;
    setBusy(`discard:${id}`);
    setNotice("");
    try {
      const result = await discardApplication({ data: { applicationId: id } });
      if (!result.ok) {
        setNotice(result.message);
        return;
      }
      if (loadDraft("kenya", userId)?.applicationId === id) clearDraft("kenya", userId);
      setSession((previous) => previous?.id === id ? null : previous);
      setEditing(false);
      setRows((previous) => previous.filter((row) => row.id !== id));
      toast.success("Membership application discarded.");
      await load();
    } catch {
      setNotice("We couldn’t discard your application. Please try again.");
    } finally {
      setBusy("");
    }
  }

  async function pay(id: string, phone: string, discountCode: string) {
    if (busy) return;
    setBusy(id); setNotice(""); setSession(null);
    try {
      const result = await startPayment({ data: { applicationId: id, phone, discountCode } });
      if (result.ok) setSession({ id, s: result.session, discountCode }); else setNotice(result.message);
    } catch { setNotice("The M-Pesa prompt could not be started. No payment has been confirmed."); }
    finally { setBusy(""); }
  }

  async function addOn(id: string, phone: string, action: "upgrade" | "coordinator", targetType?: string) {
    if (busy) return;
    setBusy(`${id}:${action}:${targetType ?? ""}`); setNotice(""); setSession(null);
    try {
      const result = await startAddOn({ data: { applicationId: id, action, phone, ...(targetType ? { targetType } : {}) } });
      if (result.ok) setSession({ id, s: result.session }); else setNotice(result.message);
    } catch { setNotice("The M-Pesa prompt could not be started. No payment has been confirmed."); }
    finally { setBusy(""); }
  }

  if (!rows.length) return <>
    <section id="member-credentials" aria-label="Membership credentials" className="grid gap-3 rounded-2xl border bg-card p-5 sm:p-6">
      <div>
        <p className="text-xs font-bold uppercase tracking-wide text-muted-foreground">Member credentials</p>
        <h2 className="mt-1 font-display text-xl font-extrabold text-primary">Certificate &amp; membership card</h2>
      </div>
      <div className="rounded-xl bg-secondary p-4 text-sm text-muted-foreground">
        Your certificate and digital membership card will be available here after you complete registration, payment and KYC verification.
      </div>
    </section>
    <section className="rounded-2xl border bg-card p-5 sm:p-6" aria-labelledby="account-membership">
      <h2 id="account-membership" className="font-display text-xl font-extrabold text-primary">My membership</h2>
      {loadState === "loading" ? <p role="status" className="mt-2 text-sm text-muted-foreground">Checking your membership…</p> : loadState === "failed" ? <>
        <p role="alert" className="mt-2 text-sm text-muted-foreground">Your membership details couldn’t load.</p>
        <Button className="mt-4" variant="outline" onClick={() => void load()}>Try again</Button>
      </> : onContinueRegistration ? <>
        <p className="mt-2 max-w-lg text-sm text-muted-foreground">Complete your KYC and pay with M-Pesa to activate your membership.</p>
        <Button size="lg" className="mt-4 w-full sm:w-fit" onClick={() => void onContinueRegistration()}>Continue registration <ArrowRight /></Button>
      </> : <p className="mt-2 max-w-lg text-sm text-muted-foreground">Finish your registration to see your membership details here.</p>}
    </section>
  </>;
  const current = primaryMembershipApplication(rows)!;
  const currentStatus = membershipStatus(current, session?.id === current.id);
  const unlocked = membershipBenefitsUnlocked(current) && current.status === "verified";
  const currentTier = getMembershipTier(current.membership_type);
  const memberNumber = profile?.bnak_member_number;
  const coordinatorActive = current.is_coordinator && !!current.coordinator_expires_at && new Date(current.coordinator_expires_at).getTime() > Date.now();
  const currentPackageName = currentTier ? coordinatorActive ? `${currentTier.name} · BNAK Coordinator` : currentTier.name : current.membership_type;
  const credentialsReady = unlocked && !!currentTier && !!memberNumber && !!current.membership_expires_at;
  const credentialLockMessage = currentStatus === "EXPIRED"
    ? "Your membership has expired. Renew to unlock your certificate and membership card again."
    : current.payment_status !== "recorded"
      ? "Your certificate and digital membership card unlock after payment and KYC verification."
      : current.status !== "verified"
        ? "Payment is recorded. Your certificate and card will unlock after BNAK verifies your KYC."
        : "Your member credentials are being prepared. Please try again shortly.";

  async function downloadCredential(kind: "certificate" | "card") {
    const expiresAt = current.membership_expires_at;
    if (credentialBusy || !unlocked || !currentTier || !memberNumber || !expiresAt) return;
    setCredentialBusy(kind);
    try {
      if (kind === "certificate") {
        const pdf = await createMembershipCertificate({
          holderName: current.full_name,
          ...(current.business_name ? { businessName: current.business_name } : {}),
          packageName: currentPackageName,
          number: memberNumber,
          country: "Kenya",
          scheme: "Kenya Membership",
        });
        downloadCertificate(pdf, memberNumber);
        toast.success("Your membership certificate has been downloaded.");
      } else {
        const pdf = await createMembershipCard({
          holderName: current.full_name,
          packageName: currentPackageName,
          number: memberNumber,
          expiresAt,
        });
        downloadMembershipCard(pdf, memberNumber);
        toast.success("Your membership card has been downloaded.");
      }
    } catch {
      toast.error(kind === "certificate" ? "Your certificate could not be prepared. Please try again." : "Your membership card could not be prepared. Please try again.");
    } finally {
      setCredentialBusy(null);
    }
  }

  return <>
    <section id="member-credentials" aria-label="Membership credentials" className="grid gap-3 rounded-2xl border bg-card p-5 sm:p-6">
      <div>
        <p className="text-xs font-bold uppercase tracking-wide text-muted-foreground">Member credentials</p>
        <h2 className="mt-1 font-display text-xl font-extrabold text-primary">Certificate &amp; membership card</h2>
      </div>
      {memberNumber && current.payment_status === "recorded"
        ? <MembershipCard name={current.full_name} number={memberNumber} active={unlocked} />
        : <div className="grid min-h-36 place-items-center rounded-xl border border-dashed bg-secondary p-5 text-center text-sm text-muted-foreground">Your digital membership card will appear here after activation.</div>}
      {credentialsReady ? <div className="flex flex-wrap gap-2">
        <Button size="sm" className="min-h-11 rounded-lg" variant="outline" disabled={!!credentialBusy} onClick={() => void downloadCredential("certificate")}>
          {credentialBusy === "certificate" ? <Loader2 className="animate-spin" /> : <Download />} Download certificate
        </Button>
        <Button size="sm" className="min-h-11 rounded-lg" variant="outline" disabled={!!credentialBusy} onClick={() => void downloadCredential("card")}>
          {credentialBusy === "card" ? <Loader2 className="animate-spin" /> : <Download />} Download card
        </Button>
      </div> : <p className="rounded-xl bg-secondary p-4 text-sm text-muted-foreground">{credentialLockMessage}</p>}
    </section>
    {currentStatus === "EXPIRING_SOON" || currentStatus === "EXPIRED" ? <div role="status" className="flex gap-3 rounded-xl border-2 border-accent bg-card p-4 text-sm">
      <BellRing className="mt-0.5 shrink-0 text-accent" />
      <p>{currentStatus === "EXPIRED"
        ? <><strong>Your membership has expired — your account is INACTIVE.</strong> Your certificate and BUY BNAK poster are locked. Renew below with M-Pesa to unlock them.</>
        : <><strong>Renewal reminder:</strong> your membership expires in {daysUntilExpiry(current.membership_expires_at!)} days ({fmt(current.membership_expires_at!)}). Renew now — the new 12 months are added after your current expiry date.</>}</p>
    </div> : null}
    <section aria-label="My membership" className="grid gap-3 rounded-xl border bg-card p-4">
      <h2 className="flex items-center gap-2 font-display text-lg font-bold text-primary"><ClipboardList /> My membership</h2>
      {rows.map((row) => {
        const tier = getMembershipTier(row.membership_type);
        const st = membershipStatus(row, session?.id === row.id);
        const rowUnlocked = membershipBenefitsUnlocked(row) && row.status === "verified";
        const renewing = row.payment_status === "recorded";
        const paymentAction = membershipApplicationPaymentAction(row, current.id);
        const additionalApplication = paymentAction === "additional";
        const phone = phones[row.id] ?? profile?.phone ?? row.phone;
        const canUseDiscount = tier?.id === "micro" && paymentAction === "pay";
        const discountCode = canUseDiscount ? discountCodes[row.id] ?? "" : "";
        const discount = membershipDiscount(discountCode, row.membership_type, renewing);
        const checkoutPrice = discount && tier ? `KSh ${tier.amount - discount}` : tier?.price;
        return <div key={row.id} className="rounded-lg bg-secondary p-3 text-sm">
          <div className="flex flex-wrap items-center justify-between gap-2"><strong>{tier?.name ?? row.membership_type}</strong>
            <span className={`rounded-full px-3 py-1 text-xs font-extrabold ${additionalApplication ? "bg-muted text-muted-foreground" : tone[st]}`}>{additionalApplication ? "Extra application" : MEMBERSHIP_STATUS_LABEL[st]}</span></div>
          <p className="mt-1 text-xs text-muted-foreground">{row.membership_expires_at ? `Valid until ${fmt(row.membership_expires_at)} · 12 months from payment` : `Applied ${fmt(row.created_at)} · membership starts when payment succeeds`}</p>
          {renewing && row.status !== "verified" ? <p className="mt-1 text-xs text-muted-foreground">Paid — waiting for BNAK KYC verification.</p> : null}
          {tier && (paymentAction === "pay" || paymentAction === "renew") ? <div className="mt-3 grid gap-2">
            {canUseDiscount && <MembershipDiscountField code={discountCode} discount={discount} disabled={!!busy || session?.id === row.id} onChange={(code) => setDiscountCodes((current) => ({ ...current, [row.id]: code }))} />}
            <label className="text-xs font-semibold">M-Pesa phone number<input type="tel" required className={inputClass} value={phone} onChange={(e) => setPhones((c) => ({ ...c, [row.id]: e.target.value }))} /></label>
            <Button className="h-12 w-full" variant="accent" disabled={!!busy || discount === null} onClick={() => void pay(row.id, phone, discountCode)}>{busy === row.id ? <Loader2 className="animate-spin" /> : null} {renewing ? "Renew" : "Pay"} {checkoutPrice} with M-Pesa</Button>
          </div> : null}
          {additionalApplication ? <p role="status" className="mt-3 rounded-lg border bg-card p-3 text-xs text-muted-foreground">Your {currentPackageName} membership is already paid. This extra application cannot be paid as another package; use your paid membership above for eligible upgrades or renewal.</p> : null}
          {row.payment_status === "pending" && !row.membership_expires_at ? <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button type="button" variant="outline" className="mt-2 min-h-11 w-full" disabled={!!busy}>
                {busy === `discard:${row.id}` ? <Loader2 className="animate-spin" /> : null}
                Discard application
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Discard this membership application?</AlertDialogTitle>
                <AlertDialogDescription>This clears your unpaid {tier?.name ?? row.membership_type} application. You can start a new registration from your account.</AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Keep application</AlertDialogCancel>
                <AlertDialogAction disabled={!!busy} onClick={() => void discard(row.id)}>Discard application</AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog> : null}
          {(() => {
            const coordActive = row.is_coordinator && !!row.coordinator_expires_at && new Date(row.coordinator_expires_at).getTime() > Date.now();
            const coordSoon = coordActive && daysUntilExpiry(row.coordinator_expires_at!) <= 30;
            const paidActive = membershipBenefitsUnlocked(row);
            const upgrades = paidActive ? upgradeOptions(row.membership_type) : [];
            const canBuyCoordinator = row.membership_type !== "coordinator" && (!coordActive || coordSoon);
            return <div className="mt-3 grid gap-2 rounded-lg border bg-card p-3">
              <p><span className="font-semibold">Member category:</span> {tier?.name ?? row.membership_type}</p>
              <p><span className="font-semibold">Coordinator status:</span> {coordActive ? <span className="rounded-full bg-brand-green px-2 py-0.5 text-xs font-extrabold text-primary-foreground">BNAK COORDINATOR · until {fmt(row.coordinator_expires_at!)}</span> : row.is_coordinator ? "EXPIRED — renew below" : "Not a Coordinator"}</p>
              {paidActive ? <>
                {upgrades.length > 0 ? <Collapsible>
                  <CollapsibleTrigger asChild>
                    <Button type="button" className="group h-12 w-full justify-between">
                      Upgrade membership <ChevronDown className="group-data-[state=open]:rotate-180" />
                    </Button>
                  </CollapsibleTrigger>
                  <CollapsibleContent>
                    <div className="mt-2 grid gap-2">
                      {upgrades.map((option) => (
                        <Button key={option.id} variant="outline" className="min-h-12 w-full whitespace-normal" disabled={!!busy} onClick={() => void addOn(row.id, phone, "upgrade", option.id)}>
                          {busy === `${row.id}:upgrade:${option.id}` ? <Loader2 className="animate-spin" /> : null}
                          Upgrade to {option.name} · pay KSh {option.fee.toLocaleString("en-KE")}
                        </Button>
                      ))}
                      <p className="text-xs text-muted-foreground">Your upgrade keeps your member number, name and ID.</p>
                    </div>
                  </CollapsibleContent>
                </Collapsible> : null}
                {canBuyCoordinator ? <>
                  <Button variant="outline" className="h-12 w-full" disabled={!!busy} onClick={() => void addOn(row.id, phone, "coordinator")}>{busy === `${row.id}:coordinator:` ? <Loader2 className="animate-spin" /> : null} {row.is_coordinator ? "Renew" : "Become a"} BNAK Coordinator · KSh {COORDINATOR_FEE.toLocaleString("en-KE")}</Button>
                  <p className="text-xs text-muted-foreground">Coordinator status lasts 12 months from payment.</p>
                </> : null}
              </> : row.payment_status === "recorded" ? <p className="text-xs text-muted-foreground">Renew your membership to upgrade or become a Coordinator.</p> : null}
            </div>;
          })()}
          {renewing && !rowUnlocked ? <p className="mt-2 flex items-center gap-1 text-xs text-muted-foreground"><Lock className="size-3" /> Certificate and membership card downloads unlock while membership is active.</p> : null}
        </div>;
      })}
      {notice ? <p role="alert" className="text-sm text-destructive">{notice}</p> : null}
      {session ? <MpesaPaymentStatusPanel session={session.s} purpose="membership" reference={session.id.slice(0, 8).toUpperCase()} phone={rows.find((r) => r.id === session.id)?.phone ?? null} onRetry={async (phone) => { const r = await startPayment({ data: { applicationId: session.id, phone, discountCode: session.discountCode ?? "" } }); return r.ok ? r.session : r.message; }} onPaid={() => { setSession(null); void load(); void navigate({ to: "/member/welcome" }); }} /> : null}
    </section>
    <section aria-label="My business details" className="grid gap-3 rounded-xl border bg-card p-4 text-sm">
      <div className="flex items-center justify-between gap-2"><h2 className="font-display text-lg font-bold text-primary">My business details</h2>
        {!editing ? <Button size="sm" variant="outline" onClick={() => setEditing(true)}><Pencil /> Edit</Button> : null}</div>
      <p className="flex items-center gap-1 text-muted-foreground"><Lock className="size-3.5" /> Verified identity (locked): <strong className="text-foreground">{current.full_name}</strong> · ID {current.id_number ? `•••${current.id_number.slice(-3)}` : "—"}</p>
      {editing ? <BusinessForm row={current} onDone={(saved) => { setEditing(false); if (saved) void load(); }} /> : <dl className="grid gap-1">
        <div><dt className="inline font-semibold">Business: </dt><dd className="inline">{current.business_name ?? "—"} · {current.business_type}</dd></div>
        <div><dt className="inline font-semibold">Monthly turnover: </dt><dd className="inline">{current.turnover_range ?? "Not provided"}</dd></div>
        <div><dt className="inline font-semibold">Location: </dt><dd className="inline">{[current.estate, current.ward, current.constituency, current.county].filter(Boolean).join(", ")}</dd></div>
        <div><dt className="inline font-semibold">Contact: </dt><dd className="inline">{current.phone} · {current.email ?? "—"}</dd></div>
      </dl>}
    </section>
  </>;
}

function BusinessForm({ row, onDone }: { row: Row; onDone: (saved: boolean) => void }) {
  const [saving, setSaving] = useState(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const f = new FormData(event.currentTarget);
    const v = (k: string) => String(f.get(k) ?? "").trim();
    setSaving(true);
    const { error } = await supabase.rpc("update_my_business_details", {
      _business_name: v("business_name"), _business_type: v("business_type"), _county: v("county"),
      _constituency: v("constituency"), _ward: v("ward"), _estate: v("estate"), _phone: v("phone"), _email: v("email"),
    });
    setSaving(false);
    if (error) { toast.error("Your details could not be saved. Check all required fields."); return; }
    toast.success("Business details updated. Your QR profile now shows them.");
    onDone(true);
  }
  const field = (name: string, label: string, value: string | null, type = "text", required = true) =>
    <label className="font-semibold">{label}{required ? " *" : ""}<input name={name} type={type} required={required} defaultValue={value ?? ""} className={inputClass} /></label>;
  return <form onSubmit={(e) => void submit(e)} className="grid gap-3 sm:grid-cols-2">
    {field("business_name", "Business name", row.business_name)}
    <label className="font-semibold">Business category *<select name="business_type" required defaultValue={row.business_type} className={inputClass}>
      {[...new Set([row.business_type, ...BUSINESS_TYPES])].map((t) => <option key={t}>{t}</option>)}</select></label>
    <label className="font-semibold">County *<select name="county" required defaultValue={row.county} className={inputClass}>
      {[...new Set([row.county, ...COUNTIES])].map((c) => <option key={c}>{c}</option>)}</select></label>
    {field("constituency", "Constituency", row.constituency, "text", false)}
    {field("ward", "Ward", row.ward, "text", false)}
    {field("estate", "Estate / market", row.estate, "text", false)}
    {field("phone", "Phone", row.phone, "tel")}
    {field("email", "Email", row.email, "email")}
    <div className="flex gap-2 sm:col-span-2"><Button type="submit" className="h-12 flex-1" disabled={saving}>{saving ? <Loader2 className="animate-spin" /> : null} Save changes</Button>
      <Button type="button" variant="outline" className="h-12" onClick={() => onDone(false)}>Cancel</Button></div>
  </form>;
}
