import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { ArrowRight, BadgeCheck, CheckCircle2, Copy, FileCheck2, ImagePlus, Loader2, MapPin, PackagePlus, Pencil, Share2, ShoppingBag, Store, TrendingUp } from "lucide-react";
import { toast } from "sonner";

import { useAccount } from "@/components/account-context";
import { MpesaPaymentStatusPanel } from "@/components/mpesa-payment-status";
import { MpesaPhoneChoice } from "@/components/mpesa-phone-choice";
import { PageHeader } from "@/components/site-parts";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { supabase } from "@/integrations/supabase/client";
import { KaziListingHistory, KaziPartnerInbox } from "@/components/kazi-chat";
import { getMyKaziDashboard, saveKaziListing, startKaziPayment, verifyKaziSale } from "@/lib/kazi.functions";
import { KAZI_CONTACT_CHANNELS, type KaziContactChannel, KAZI_MAX_LISTINGS, KAZI_PACKAGES, kaziCanAddListing, kaziCommissionLabel, kaziListingSchema, kaziReferralUrl, kaziSubscriptionStatus, kaziTierName, type KaziTier } from "@/lib/kazi-rules";
import type { MpesaPaymentSession } from "@/lib/mpesa-rules";

type KaziData = Awaited<ReturnType<typeof getMyKaziDashboard>>;
type KaziListing = KaziData["listings"][number];
type Partner = KaziData["partnerApplications"][number];
const money = (value: number) => `KSh ${value.toLocaleString("en-KE", { maximumFractionDigits: 2 })}`;
const input = "mt-1.5 min-h-11 w-full rounded-xl border bg-background px-3 py-2.5 text-base outline-none focus:border-primary focus:ring-2 focus:ring-ring/40";

export function KaziMemberDashboard() {
  const { data } = useSuspenseQuery({ queryKey: ["my-kazi-dashboard"], queryFn: () => getMyKaziDashboard() });
  const { user } = useAccount();
  const queryClient = useQueryClient();
  const refresh = async () => { await queryClient.invalidateQueries({ queryKey: ["my-kazi-dashboard"] }); };
  const memberSales = data.sales.filter((sale) => sale.member_id === user?.id);
  const memberCommission = memberSales.reduce((total, sale) => total + sale.commission_amount, 0);

  return <>
    <PageHeader eyebrow="BNAK KAZI" title="My opportunities & earnings" intro="Share your unique referral links, follow verified sales and manage your partner opportunities." />
    <section className="mx-auto max-w-6xl px-5 py-8">
      <div className="mb-6 flex flex-wrap gap-3"><Button asChild variant="outline"><Link to="/kazi"><Store /> Browse KAZI marketplace</Link></Button>{data.partnerEligible ? <Button asChild variant="outline"><Link to="/partners">My partner registration</Link></Button> : null}</div>
      {!data.memberActive ? <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-secondary p-4"><p className="text-sm text-primary">Active paid BNAK membership is required to join opportunities and unlock partner contacts.</p><Button asChild size="sm"><Link to="/join">Activate membership</Link></Button></div> : null}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[["Opportunities", data.opportunities.length, Share2], ["Referral visits", data.visits.filter((visit) => data.opportunities.some((item) => item.id === visit.opportunity_id)).length, TrendingUp], ["Verified sales", memberSales.length, BadgeCheck], ["Verified commission", money(memberCommission), CheckCircle2]].map(([label, value, Icon]) => {
          const StatIcon = Icon as typeof Share2;
          return <article key={label as string} className="rounded-2xl border bg-card p-4"><StatIcon className="h-5 w-5 text-primary" /><p className="mt-3 font-display text-xl font-extrabold text-primary md:text-2xl">{value as string | number}</p><p className="mt-1 text-xs text-muted-foreground md:text-sm">{label as string}</p></article>;
        })}
      </div>

      <Tabs defaultValue="opportunities" className="mt-8">
        <TabsList className={`grid h-auto w-full grid-cols-1 gap-1 ${data.partnerEligible ? "sm:grid-cols-2" : ""}`}>
          <TabsTrigger value="opportunities" className="min-h-12">My referral opportunities</TabsTrigger>
          {data.partnerEligible ? <TabsTrigger value="partner" className="min-h-12">Partner studio</TabsTrigger> : null}
        </TabsList>
        <TabsContent value="opportunities" className="mt-5">
          {data.opportunities.length === 0 ? <div className="rounded-3xl border bg-card p-8 text-center"><Share2 className="mx-auto h-10 w-10 text-primary" /><h2 className="mt-3 font-display text-2xl font-bold text-primary">Choose your first opportunity</h2><p className="mx-auto mt-2 max-w-lg text-sm text-muted-foreground">You can join multiple approved products and services. Each one receives its own referral code.</p><Button asChild className="mt-5"><Link to="/kazi">Browse opportunities <ArrowRight /></Link></Button></div> : <div className="grid gap-4">
            {data.opportunities.map((opportunity) => {
              const visits = data.visits.filter((visit) => visit.opportunity_id === opportunity.id).length;
              const sales = memberSales.filter((sale) => sale.opportunity_id === opportunity.id);
              const commission = sales.reduce((total, sale) => total + sale.commission_amount, 0);
              const url = typeof window === "undefined" ? "" : kaziReferralUrl(window.location.origin, opportunity.referral_code);
              return <article key={opportunity.id} className="rounded-2xl border bg-card p-5 md:p-6">
                <div className="flex flex-wrap items-start justify-between gap-3"><div><p className="text-xs font-bold uppercase tracking-wide text-accent">Active referral opportunity</p><h2 className="mt-1 font-display text-xl font-extrabold text-primary">{opportunity.listing_title}</h2></div><span className="rounded-full bg-secondary px-3 py-1 font-mono text-sm font-bold text-primary">{opportunity.referral_code}</span></div>
                <div className="mt-4 grid grid-cols-3 gap-2 text-center"><div className="rounded-xl bg-secondary p-3"><strong className="block text-lg text-primary">{visits}</strong><span className="text-xs text-muted-foreground">Referral visits</span></div><div className="rounded-xl bg-secondary p-3"><strong className="block text-lg text-primary">{sales.length}</strong><span className="text-xs text-muted-foreground">Verified sales</span></div><div className="rounded-xl bg-secondary p-3"><strong className="block text-lg text-primary">{money(commission)}</strong><span className="text-xs text-muted-foreground">Commission</span></div></div>
                <label className="mt-4 block text-sm font-semibold">Your unique referral link<input readOnly className={`${input} font-mono text-sm`} value={url} onFocus={(event) => event.target.select()} /></label>
                <Button className="mt-3" variant="outline" onClick={() => { void navigator.clipboard.writeText(url).then(() => toast.success("Referral link copied.")); }}><Copy /> Copy referral link</Button>
              </article>;
            })}
          </div>}
          {memberSales.length ? <div className="mt-6 rounded-2xl border bg-card p-5"><h2 className="font-display text-xl font-bold text-primary">My verified sales</h2><ul className="mt-4 grid gap-3">{memberSales.map((sale) => <li key={sale.id} className="grid gap-2 rounded-xl bg-secondary p-4 text-sm sm:grid-cols-[1fr_auto]"><span><strong className="block text-primary">{sale.listing_title}</strong><span className="text-muted-foreground">Ref {sale.sale_reference} · {new Intl.DateTimeFormat("en-KE", { dateStyle: "medium" }).format(new Date(sale.verified_at))}</span></span><span className="font-semibold text-primary">Sale {money(sale.sale_amount)} · Commission {money(sale.commission_amount)}</span></li>)}</ul></div> : null}
        </TabsContent>
        {data.partnerEligible ? <TabsContent value="partner" className="mt-5"><PartnerStudio data={data} refresh={refresh} /></TabsContent> : null}
      </Tabs>
      <div className="mt-6"><KaziPartnerInbox listingTitles={Object.fromEntries([...data.listings.map((l) => [l.id, l.title] as const), ...data.opportunities.map((o) => [o.listing_id, o.listing_title] as const)])} /></div>
    </section>
  </>;
}

function PartnerStudio({ data, refresh }: { data: KaziData; refresh: () => Promise<void> }) {
  const { user } = useAccount();
  const pay = useServerFn(startKaziPayment);
  const [payTarget, setPayTarget] = useState<{ partner: Partner; tier: KaziTier } | null>(null);
  const [session, setSession] = useState<MpesaPaymentSession | null>(null);
  const [reference, setReference] = useState("");
  const [payPhone, setPayPhone] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<KaziListing | null>(null);
  const partnerSales = data.sales.filter((sale) => sale.partner_id === user?.id);
  const activeSubscription = data.subscriptions.some((sub) => kaziSubscriptionStatus(sub) === "ACTIVE");

  async function startPayment(phone: string) {
    if (!payTarget || busy) return;
    setBusy(true); setMessage(""); setPayPhone(phone);
    try {
      const result = await pay({ data: { partnerApplicationId: payTarget.partner.id, targetTier: payTarget.tier, phone } });
      if (!result.ok) { setMessage(result.message); return; }
      setSession(result.session); setReference(result.reference);
    } catch { setMessage("The M-Pesa prompt could not be started. Please try again."); }
    finally { setBusy(false); }
  }

  return <div className="grid gap-6">
    <section aria-labelledby="kazi-subscriptions" className="rounded-3xl border bg-card p-5 md:p-6">
      <h2 id="kazi-subscriptions" className="font-display text-2xl font-extrabold text-primary">KAZI subscriptions</h2>
      <p className="mt-1 text-sm text-muted-foreground">Separate from BNAK membership. Renew monthly by M-Pesa; early renewal extends the current period.</p>
      <div className="mt-5 grid gap-5">{data.partnerApplications.map((partner) => {
        const subscription = data.subscriptions.find((item) => item.partner_application_id === partner.id);
        const status = subscription ? kaziSubscriptionStatus(subscription) : "PENDING";
        const targets: KaziTier[] = !subscription ? [partner.tier as KaziTier] : subscription.tier === "county" ? ["county", "national"] : ["national"];
        return <article key={partner.id} className="rounded-2xl border p-4 md:p-5">
          <div className="flex flex-wrap items-start justify-between gap-3"><div><h3 className="font-display text-lg font-bold text-primary">{partner.company_name}</h3><p className="text-xs text-muted-foreground">{partner.reference} · Approved {partner.tier} partner</p></div><span className={`rounded-full px-3 py-1 text-xs font-bold ${status === "ACTIVE" ? "bg-brand-green/10 text-primary" : "bg-secondary text-primary"}`}>{status}</span></div>
          {subscription ? <p className="mt-3 flex items-center gap-2 text-sm text-muted-foreground"><MapPin className="h-4 w-4" />{kaziTierName(subscription.tier)} · {subscription.county ? `${subscription.county} County` : "All 47 counties"}{subscription.current_period_end ? ` · Valid until ${new Intl.DateTimeFormat("en-KE", { dateStyle: "medium" }).format(new Date(subscription.current_period_end))}` : ""}</p> : null}
          <div className="mt-4 grid gap-3 sm:grid-cols-2">{targets.map((tier) => {
            const item = KAZI_PACKAGES.find((pack) => pack.id === tier)!;
            const selected = payTarget?.partner.id === partner.id && payTarget.tier === tier;
            return <button type="button" key={tier} onClick={() => { setPayTarget({ partner, tier }); setSession(null); setMessage(""); }} className={`rounded-2xl border-2 p-4 text-left ${selected ? "border-primary bg-secondary" : "bg-card hover:border-primary/40"}`}><span className="block font-display font-bold text-primary">{item.name}</span><span className="mt-1 block text-xl font-extrabold text-accent">{money(item.monthlyFee)}<span className="text-sm font-normal text-muted-foreground"> / month</span></span><span className="mt-1 block text-sm text-muted-foreground">{item.coverage} · {subscription?.tier === tier ? "Pay or renew" : subscription ? "Upgrade coverage" : "Start subscription"}</span></button>;
          })}</div>
          {payTarget?.partner.id === partner.id && !session ? <MpesaPhoneChoice registeredPhone={partner.phone} busy={busy} label={`Pay ${money(KAZI_PACKAGES.find((item) => item.id === payTarget.tier)?.monthlyFee ?? 0)} by M-Pesa`} onPay={(phone) => void startPayment(phone)} /> : null}
          {payTarget?.partner.id === partner.id && session ? <MpesaPaymentStatusPanel session={session} purpose="kazi" reference={reference} phone={payPhone} onPaid={() => void refresh()} onRetry={async (phone) => { setPayPhone(phone); const result = await pay({ data: { partnerApplicationId: partner.id, targetTier: payTarget.tier, phone } }); return result.ok ? result.session : result.message; }} /> : null}
        </article>;
      })}</div>
      {message ? <p role="alert" className="mt-4 text-sm text-destructive">{message}</p> : null}
    </section>

    <section aria-labelledby="kazi-listings" className="rounded-3xl border bg-card p-5 md:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3"><div><h2 id="kazi-listings" className="font-display text-2xl font-extrabold text-primary">My product &amp; service listings</h2><p className="mt-1 text-sm text-muted-foreground">{data.listings.length} of {KAZI_MAX_LISTINGS} listings used. New listings and key changes require BNAK approval.</p></div><Button disabled={!activeSubscription || !kaziCanAddListing(data.listings.length)} onClick={() => { setEditing(null); setFormOpen(true); }}><PackagePlus /> Add listing</Button></div>
      {!activeSubscription ? <p className="mt-4 rounded-xl bg-secondary p-4 text-sm text-primary">Complete a monthly KAZI payment before adding or editing listings.</p> : null}
      {formOpen ? <div className="mt-5"><ListingForm key={editing?.id ?? "new"} data={data} existing={editing} onCancel={() => setFormOpen(false)} onSaved={async () => { setFormOpen(false); await refresh(); }} /></div> : null}
      {data.listings.length === 0 && !formOpen ? <div className="mt-5 rounded-2xl bg-secondary p-6 text-center text-sm text-muted-foreground">No listings yet. Add up to five products or services for administrator review.</div> : <div className="mt-5 grid gap-3">{data.listings.map((listing) => <article key={listing.id} className="rounded-2xl border p-4"><div className="flex flex-wrap items-start justify-between gap-3"><div><p className="text-xs font-bold uppercase text-muted-foreground">{listing.kind === "product" ? "Goods" : "Services"} · {listing.county ? `${listing.county} County` : "All 47 counties"}</p><h3 className="mt-1 font-display text-lg font-bold text-primary">{listing.title}</h3></div><span className="rounded-full bg-secondary px-3 py-1 text-xs font-bold capitalize text-primary">{listing.status}</span></div><p className="mt-2 text-sm text-muted-foreground">{money(listing.price)} · {kaziCommissionLabel(listing.commission_type, listing.commission_value)}</p>{listing.admin_notes ? <p className="mt-2 text-sm"><strong>Administrator notes:</strong> {listing.admin_notes}</p> : null}<div className="mt-3 flex flex-wrap gap-2"><Button size="sm" variant="outline" disabled={!activeSubscription} onClick={() => { setEditing(listing); setFormOpen(true); }}><Pencil /> Edit listing</Button></div><KaziListingHistory listingId={listing.id} /></article>)}</div>}
    </section>

    <SaleVerification data={data} refresh={refresh} />

    <section className="rounded-3xl border bg-card p-5 md:p-6">
      <h2 className="font-display text-2xl font-extrabold text-primary">Partner sales &amp; commissions</h2>
      <p className="mt-1 text-sm text-muted-foreground">Verified sales are immutable and linked to the member referral code.</p>
      {partnerSales.length === 0 ? <p className="mt-4 text-sm text-muted-foreground">No verified sales yet.</p> : <ul className="mt-4 grid gap-3">{partnerSales.map((sale) => <li key={sale.id} className="grid gap-2 rounded-xl bg-secondary p-4 text-sm md:grid-cols-[1fr_auto]"><span><strong className="block text-primary">{sale.listing_title}</strong><span className="text-muted-foreground">Sale ref {sale.sale_reference} · {new Intl.DateTimeFormat("en-KE", { dateStyle: "medium" }).format(new Date(sale.verified_at))}</span></span><span className="font-semibold text-primary">Sale {money(sale.sale_amount)} · Commission {money(sale.commission_amount)}</span></li>)}</ul>}
    </section>
  </div>;
}

function ListingForm({ data, existing, onCancel, onSaved }: { data: KaziData; existing: KaziListing | null; onCancel: () => void; onSaved: () => Promise<void> }) {
  const { user } = useAccount();
  const save = useServerFn(saveKaziListing);
  const activePartners = data.partnerApplications.filter((partner) => data.subscriptions.some((sub) => sub.partner_application_id === partner.id && kaziSubscriptionStatus(sub) === "ACTIVE"));
  const [id] = useState(() => existing?.id ?? crypto.randomUUID());
  const [partnerId, setPartnerId] = useState(existing?.partner_application_id ?? activePartners[0]?.id ?? "");
  const [values, setValues] = useState({ title: existing?.title ?? "", kind: existing?.kind ?? "product", description: existing?.description ?? "", price: existing?.price.toString() ?? "", commissionType: existing?.commission_type ?? "percentage", commissionValue: existing?.commission_value.toString() ?? "", stockQuantity: existing?.stock_quantity?.toString() ?? "", priceUnit: existing?.price_unit ?? "", availability: existing?.availability ?? "", serviceDetails: existing?.service_details ?? "", salesVerification: existing?.sales_verification ?? "", paymentTerms: existing?.payment_terms ?? "" });
  const [channels, setChannels] = useState<KaziContactChannel[]>(Array.isArray(existing?.contact_channels) ? (existing.contact_channels as KaziContactChannel[]) : []);
  const toggleChannel = (type: KaziContactChannel["type"], on: boolean) => setChannels(on ? [...channels, { type, value: "" }] : channels.filter((c) => c.type !== type));
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  function chooseImage(selected?: File) {
    if (!selected) return;
    if (!["image/jpeg", "image/png", "image/webp"].includes(selected.type) || selected.size > 5 * 1024 * 1024) { setMessage("Choose a JPEG, PNG or WebP image no larger than 5 MB."); return; }
    if (preview) URL.revokeObjectURL(preview);
    setFile(selected); setPreview(URL.createObjectURL(selected)); setMessage("");
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!user || !partnerId) { setMessage("An active partner subscription is required."); return; }
    if (!file && !existing) { setMessage("Choose a product or service image."); return; }
    const parsed = kaziListingSchema.safeParse({ id, partnerApplicationId: partnerId, title: values.title, kind: values.kind, description: values.description, price: Number(values.price), commissionType: values.commissionType, commissionValue: Number(values.commissionValue), imagePath: existing?.image_path ?? `${user.id}/${id}/pending`, stockQuantity: values.stockQuantity.trim() === "" ? null : Number(values.stockQuantity), priceUnit: values.priceUnit.trim() || null, availability: values.availability.trim() || null, serviceDetails: values.serviceDetails.trim() || null, salesVerification: values.salesVerification, paymentTerms: values.paymentTerms, contactChannels: channels });
    if (!parsed.success) { setMessage(parsed.error.issues[0]?.message ?? "Check the listing details."); return; }
    setBusy(true); setMessage("");
    try {
      let imagePath = existing?.image_path ?? "";
      if (file) {
        const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "-").slice(-80);
        imagePath = `${user.id}/${id}/${crypto.randomUUID()}-${safeName}`;
        const { error } = await supabase.storage.from("bnak-kazi-images").upload(imagePath, file, { contentType: file.type, upsert: false });
        if (error) { setMessage("The image could not be uploaded. Check your active subscription and try again."); return; }
      }
      const result = await save({ data: { ...parsed.data, imagePath } });
      if (!result.ok) { setMessage(result.message); return; }
      toast.success(result.message); await onSaved();
    } catch { setMessage("The listing could not be saved. Please try again."); }
    finally { setBusy(false); }
  }

  return <form noValidate onSubmit={(event) => void submit(event)} className="grid gap-4 rounded-2xl bg-secondary p-4 md:p-5">
    <h3 className="font-display text-xl font-bold text-primary">{existing ? "Edit listing" : "New KAZI listing"}</h3>
    {existing ? <p className="text-xs text-muted-foreground">Changes to title, price, description, image, commission, terms or contacts go back to BNAK for approval. Stock and availability updates stay live.</p> : null}
    <label className="text-sm font-semibold">Partner registration<select className={input} value={partnerId} disabled={!!existing} onChange={(event) => setPartnerId(event.target.value)}>{activePartners.map((partner) => <option key={partner.id} value={partner.id}>{partner.company_name}</option>)}</select></label>
    <div className="grid gap-4 sm:grid-cols-2"><label className="text-sm font-semibold">{values.kind === "product" ? "Product name *" : "Service name *"}<input className={input} maxLength={140} value={values.title} onChange={(event) => setValues({ ...values, title: event.target.value })} /></label><fieldset className="text-sm font-semibold"><legend>Marketplace category *</legend><div className="mt-1 grid grid-cols-2 gap-2">{([["product", "GOODS"], ["service", "SERVICES"]] as const).map(([kind, label]) => <button key={kind} type="button" aria-pressed={values.kind === kind} onClick={() => setValues({ ...values, kind })} className={`h-12 rounded-xl border-2 font-bold ${values.kind === kind ? "border-primary bg-primary text-primary-foreground" : "bg-card text-primary"}`}>{label}</button>)}</div></fieldset></div>
    {values.kind === "product" ? <div className="grid gap-4 sm:grid-cols-2"><label className="text-sm font-semibold">Stock quantity available *<input className={input} type="number" min="0" step="1" inputMode="numeric" value={values.stockQuantity} onChange={(event) => setValues({ ...values, stockQuantity: event.target.value })} /></label><label className="text-sm font-semibold">Selling unit *<input className={input} maxLength={60} placeholder="e.g. per piece, per kg, per carton" value={values.priceUnit} onChange={(event) => setValues({ ...values, priceUnit: event.target.value })} /></label></div> : <div className="grid gap-4 sm:grid-cols-2"><label className="text-sm font-semibold">Availability *<input className={input} maxLength={200} placeholder="e.g. Mon–Sat, 8am–6pm" value={values.availability} onChange={(event) => setValues({ ...values, availability: event.target.value })} /></label><label className="text-sm font-semibold">Service details *<input className={input} maxLength={400} placeholder="e.g. 2-hour session, within your county" value={values.serviceDetails} onChange={(event) => setValues({ ...values, serviceDetails: event.target.value })} /></label></div>}
    <label className="text-sm font-semibold">Description *<textarea className={`${input} min-h-28 resize-y`} maxLength={1600} value={values.description} onChange={(event) => setValues({ ...values, description: event.target.value })} /></label>
    <div className="grid gap-4 sm:grid-cols-2"><label className="text-sm font-semibold">Price (KSh) *<input className={input} type="number" min="1" step="0.01" inputMode="decimal" value={values.price} onChange={(event) => setValues({ ...values, price: event.target.value })} /></label><label className="text-sm font-semibold">Commission type<select className={input} value={values.commissionType} onChange={(event) => setValues({ ...values, commissionType: event.target.value as "percentage" | "fixed" })}><option value="percentage">Percentage of sale</option><option value="fixed">Fixed KSh per sale</option></select></label></div>
    <label className="text-sm font-semibold">{values.commissionType === "percentage" ? "Commission percentage (%)" : "Commission amount (KSh)"} *<input className={input} type="number" min="0.01" max={values.commissionType === "percentage" ? 100 : undefined} step="0.01" inputMode="decimal" value={values.commissionValue} onChange={(event) => setValues({ ...values, commissionValue: event.target.value })} /></label>
    <label className="text-sm font-semibold">How successful sales will be verified *<textarea className={`${input} min-h-20 resize-y`} maxLength={800} placeholder="e.g. Member shares the referral code at checkout; we confirm against our M-Pesa receipt." value={values.salesVerification} onChange={(event) => setValues({ ...values, salesVerification: event.target.value })} /></label>
    <label className="text-sm font-semibold">Commission payment terms *<textarea className={`${input} min-h-20 resize-y`} maxLength={800} placeholder="e.g. Paid by M-Pesa within 7 days of a verified sale." value={values.paymentTerms} onChange={(event) => setValues({ ...values, paymentTerms: event.target.value })} /></label>
    <fieldset className="grid gap-2 rounded-2xl bg-card p-4 text-sm"><legend className="font-semibold">How members can reach you</legend>
      <p className="flex items-center gap-2 font-semibold text-primary"><input type="checkbox" checked disabled className="h-5 w-5 accent-primary" /> Chat with Partner (always on)</p>
      {KAZI_CONTACT_CHANNELS.map((option) => { const current = channels.find((c) => c.type === option.type); return <div key={option.type} className="grid gap-2 sm:grid-cols-[10rem_1fr] sm:items-center">
        <label className="flex items-center gap-2 font-semibold"><input type="checkbox" className="h-5 w-5 accent-primary" checked={!!current} onChange={(event) => toggleChannel(option.type, event.target.checked)} />{option.label}</label>
        {current ? <input className={input} aria-label={`${option.label} contact`} type={option.type === "email" ? "email" : "tel"} placeholder={option.type === "email" ? "sales@company.co.ke" : "07XX XXX XXX"} value={current.value} onChange={(event) => setChannels(channels.map((c) => c.type === option.type ? { ...c, value: event.target.value } : c))} /> : null}
      </div>; })}
      <p className="text-xs text-muted-foreground">Only signed-in, active BNAK members can see these contacts.</p>
    </fieldset>
    <label className="flex min-h-16 cursor-pointer items-center justify-center gap-3 rounded-2xl border-2 border-dashed bg-card p-4 text-center text-sm font-semibold text-primary"><ImagePlus className="h-6 w-6" />{file ? file.name : existing ? "Replace current image (optional)" : "Choose product/service image *"}<input type="file" className="sr-only" accept="image/jpeg,image/png,image/webp" onChange={(event) => chooseImage(event.target.files?.[0])} /></label>
    {preview ? <img src={preview} alt="New listing preview" className="max-h-72 w-full rounded-2xl object-cover" /> : existing ? <p className="text-xs text-muted-foreground">The current image will be retained unless you choose a replacement.</p> : null}
    <p className="text-xs text-muted-foreground">JPEG, PNG or WebP, maximum 5 MB. Coverage and location come automatically from your KAZI subscription.</p>
    {message ? <p role="alert" className="text-sm text-destructive">{message}</p> : null}
    <div className="flex flex-wrap gap-2"><Button type="submit" disabled={busy}>{busy ? <Loader2 className="animate-spin" /> : <FileCheck2 />} {existing ? "Save changes" : "Submit for approval"}</Button><Button type="button" variant="outline" disabled={busy} onClick={onCancel}>Cancel</Button></div>
  </form>;
}

function SaleVerification({ data, refresh }: { data: KaziData; refresh: () => Promise<void> }) {
  const verify = useServerFn(verifyKaziSale);
  const approved = data.listings.filter((listing) => listing.status === "approved" && data.subscriptions.some((sub) => sub.partner_application_id === listing.partner_application_id && kaziSubscriptionStatus(sub) === "ACTIVE"));
  const [values, setValues] = useState({ listingId: "", referralCode: "", saleReference: "", saleAmount: "" });
  const listingId = values.listingId || approved[0]?.id || "";
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  async function submit(event: React.FormEvent) {
    event.preventDefault(); setBusy(true); setMessage("");
    try {
      const result = await verify({ data: { listingId, referralCode: values.referralCode, saleReference: values.saleReference, saleAmount: Number(values.saleAmount) } });
      if (!result.ok) { setMessage(result.message); return; }
      toast.success("Sale verified and commission recorded."); setValues({ listingId: "", referralCode: "", saleReference: "", saleAmount: "" }); await refresh();
    } catch { setMessage("The sale could not be verified. Check all details and try again."); }
    finally { setBusy(false); }
  }

  return <section className="rounded-3xl border bg-card p-5 md:p-6"><h2 className="font-display text-2xl font-extrabold text-primary">Verify a referral sale</h2><p className="mt-1 text-sm text-muted-foreground">Enter the member’s referral code and a real sale or receipt reference. Commission is calculated from the approved listing.</p>
    {approved.length === 0 ? <p className="mt-4 rounded-xl bg-secondary p-4 text-sm text-muted-foreground">An approved listing and active subscription are required.</p> : <form noValidate onSubmit={(event) => void submit(event)} className="mt-5 grid gap-4 sm:grid-cols-2">
      <label className="text-sm font-semibold sm:col-span-2">Approved listing<select className={input} value={listingId} onChange={(event) => setValues({ ...values, listingId: event.target.value })}>{approved.map((listing) => <option key={listing.id} value={listing.id}>{listing.title} · {kaziCommissionLabel(listing.commission_type, listing.commission_value)}</option>)}</select></label>
      <label className="text-sm font-semibold">Member referral code *<input className={`${input} font-mono uppercase`} placeholder="KAZI-XXXXXXXXXX" maxLength={15} value={values.referralCode} onChange={(event) => setValues({ ...values, referralCode: event.target.value.toUpperCase() })} /></label>
      <label className="text-sm font-semibold">Sale / receipt reference *<input className={input} maxLength={120} value={values.saleReference} onChange={(event) => setValues({ ...values, saleReference: event.target.value })} /></label>
      <label className="text-sm font-semibold">Confirmed sale amount (KSh) *<input className={input} type="number" min="0.01" step="0.01" inputMode="decimal" value={values.saleAmount} onChange={(event) => setValues({ ...values, saleAmount: event.target.value })} /></label>
      <div className="flex items-end">{message ? <p role="alert" className="text-sm text-destructive">{message}</p> : null}<Button type="submit" disabled={busy} className="ml-auto">{busy ? <Loader2 className="animate-spin" /> : <BadgeCheck />} Verify sale</Button></div>
    </form>}
  </section>;
}
