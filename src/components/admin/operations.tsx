import { supabase } from "@/integrations/supabase/client";
import { useState } from "react";
import { queryOptions, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { CalendarDays, Check, ClipboardCheck, CreditCard, FileCheck, FileText, Globe, Handshake, Loader2, MessageCircle, MessageSquare, Search, ShieldCheck, Users } from "lucide-react";
import { toast } from "sonner";

import { PartnerCommissionReview } from "@/components/partner-commission-review";
import { PartnerDirectoryReview } from "@/components/partner-directory-review";
import { KaziListingReview } from "@/components/kazi-listing-review";
import { PageHeader } from "@/components/site-parts";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { Tables } from "@/integrations/supabase/types";
import { EVENTS, getMembershipTier } from "@/lib/site-data";
import { eacPackage } from "@/lib/eac-rules";
import {
  CONTACT_STATUSES,
  EVENT_REGISTRATION_STATUSES,
  LOAN_REVIEW_STATUSES,
  MEMBERSHIP_REVIEW_STATUSES,
  PAYMENT_METHODS,
  adminOverviewCounts,
  membershipIsActive,
} from "@/lib/operations-rules";
import {
  getMembershipDocumentUrl,
  getOperationsDashboard,
  publishEventFees,
  recordMembershipPayment,
  updateContactMessageStatus,
  updateEventRegistrationStatus,
  updateLoanReview,
  updateMembershipReview,
} from "@/lib/operations.functions";

const operationsQuery = queryOptions({
  queryKey: ["bnak-operations-dashboard"],
  queryFn: () => getOperationsDashboard(),
});

type Membership = Tables<"membership_applications">;
type EacApplication = Tables<"eac_kyc_applications">;
type Loan = Tables<"loan_applications">;
type EventRegistration = Tables<"event_registrations">;
type ContactMessage = Tables<"contact_messages">;
type ReviewTarget = { kind: "membership" | "loan"; id: string; name: string; status: string; notes: string };
type PaymentMethod = (typeof PAYMENT_METHODS)[number];

const inputClass = "mt-1.5 min-h-11 w-full rounded-lg border bg-background px-3 py-2.5 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-ring/40";
const statusLabel = (status: string) => status.replaceAll("_", " ").replace(/\b\w/g, (letter) => letter.toUpperCase());
const money = (amount: number) => `KSh ${amount.toLocaleString("en-KE")}`;

function StatusBadge({ status }: { status: string }) {
  return <span className={`inline-flex rounded-full px-3 py-1 text-xs font-bold ${status === "verified" || status === "resolved" || status === "attended" ? "bg-brand-green/10 text-brand-green" : status === "rejected" || status === "cancelled" ? "bg-destructive/10 text-destructive" : "bg-secondary text-primary"}`}>{statusLabel(status)}</span>;
}

function Empty({ children }: { children: string }) {
  return <div className="mt-4 rounded-2xl border bg-card p-8 text-center text-muted-foreground">{children}</div>;
}

export function OperationsOverview() {
  const { data } = useSuspenseQuery(operationsQuery);
  if (!data.authorized) {
    return <section className="mx-auto max-w-2xl px-5 py-16 text-center"><ShieldCheck className="mx-auto h-10 w-10 text-primary" /><h1 className="mt-4 font-display text-3xl font-extrabold text-primary">Administrator access required</h1><p className="mt-3 text-muted-foreground">This account cannot view operations records. Ask the BNAK system administrator to grant access.</p></section>;
  }
  const counts = adminOverviewCounts(data);
  const stats = [
    { label: "Membership applications", value: counts.memberships, Icon: Users },
    { label: "Active memberships", value: counts.activeMemberships, Icon: ShieldCheck },
    { label: "Memberships awaiting review", value: counts.membershipReviews, Icon: ClipboardCheck },
    { label: "Membership payments pending", value: counts.membershipPayments, Icon: CreditCard },
    { label: "EAC applications", value: counts.eacApplications, Icon: Globe },
    { label: "Loans awaiting review", value: counts.loanReviews, Icon: FileCheck },
    { label: "Partner applications awaiting review", value: counts.partnerReviews, Icon: Handshake },
    { label: "Event registrations", value: counts.eventRegistrations, Icon: CalendarDays },
    { label: "Open contact messages", value: counts.openMessages, Icon: MessageSquare },
  ];
  return <>
    <PageHeader eyebrow="Administration" title="Overview" intro="A snapshot of membership, programme applications and work awaiting review." />
    <section className="mx-auto max-w-6xl px-5 py-8 md:py-10">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
        {stats.map(({ label, value, Icon }) => <article key={label} className="rounded-2xl border bg-card p-5">
          <div className="flex items-start justify-between gap-3">
            <div><p className="text-sm font-semibold text-muted-foreground">{label}</p><p className="mt-2 font-display text-3xl font-extrabold text-primary">{value.toLocaleString("en-KE")}</p></div>
            <span className="rounded-xl bg-secondary p-2 text-primary"><Icon className="h-5 w-5" aria-hidden="true" /></span>
          </div>
        </article>)}
      </div>
      <p className="mt-5 text-sm text-muted-foreground">Use the administration tabs above to review applications and manage programme records.</p>
    </section>
  </>;
}

export function OperationsAdmin() {
  const { data } = useSuspenseQuery(operationsQuery);
  const queryClient = useQueryClient();
  const reviewMembership = useServerFn(updateMembershipReview);
  const reviewLoan = useServerFn(updateLoanReview);
  const recordPayment = useServerFn(recordMembershipPayment);
  const openDocument = useServerFn(getMembershipDocumentUrl);
  const saveEventFees = useServerFn(publishEventFees);
  const changeMessageStatus = useServerFn(updateContactMessageStatus);
  const changeRegistrationStatus = useServerFn(updateEventRegistrationStatus);
  const [search, setSearch] = useState("");
  const [busy, setBusy] = useState("");
  const [review, setReview] = useState<ReviewTarget | null>(null);
  const [reviewStatus, setReviewStatus] = useState("under_review");
  const [reviewNotes, setReviewNotes] = useState("");
  const [payment, setPayment] = useState<Membership | null>(null);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("mpesa");
  const [paymentReference, setPaymentReference] = useState("");
  const [eventKey, setEventKey] = useState(EVENTS[0]?.date ?? "");
  const currentFees = data.eventFees.find((fee) => fee.event_key === eventKey);
  const [feeForm, setFeeForm] = useState({ isFree: false, individual: "", corporate: "", group: "" });
  const [eventLocation, setEventLocation] = useState("");
  async function saveLocation() {
    const value = eventLocation.trim();
    const { error } = value
      ? await supabase.from("event_locations").upsert({ event_key: eventKey, location: value, updated_at: new Date().toISOString() })
      : await supabase.from("event_locations").delete().eq("event_key", eventKey);
    if (error) toast.error("Location could not be saved."); else toast.success(value ? "Event location saved." : "Location removed.");
  }

  if (!data.authorized) {
    return <section className="mx-auto max-w-2xl px-5 py-16 text-center"><ShieldCheck className="mx-auto h-10 w-10 text-primary" /><h1 className="mt-4 font-display text-3xl font-extrabold text-primary">Administrator access required</h1><p className="mt-3 text-muted-foreground">This account cannot view operations records. Ask the BNAK system administrator to grant access.</p></section>;
  }

  const term = search.trim().toLowerCase();
  const memberships = data.memberships.filter((application) => !term || [application.full_name, application.business_name ?? "", application.county, application.bnak_member_number ?? ""].some((value) => value.toLowerCase().includes(term)));
  const eacApplications = data.eacApplications.filter((application) => !term || [application.full_name, application.business_name, application.nationality_country, application.reference].some((value) => value.toLowerCase().includes(term)));
  const loans = data.loans.filter((application) => !term || [application.full_name, application.business_name, application.county, application.application_reference ?? ""].some((value) => value.toLowerCase().includes(term)));
  const partnerApplications = data.partnerApplications.filter((application) => !term || [application.company_name, application.contact_person, application.reference, application.county ?? "", application.organisation_type ?? ""].some((value) => value.toLowerCase().includes(term)));
  const commissionApplications = partnerApplications.filter((application) => application.commission_requested);

  async function refresh() {
    await queryClient.invalidateQueries({ queryKey: operationsQuery.queryKey });
  }

  function beginReview(target: ReviewTarget, status: string) {
    setReview(target);
    setReviewStatus(status);
    setReviewNotes(target.notes);
  }

  async function submitReview() {
    if (!review || busy) return;
    setBusy(review.id);
    try {
      const result = review.kind === "membership"
        ? await reviewMembership({ data: { id: review.id, status: reviewStatus as (typeof MEMBERSHIP_REVIEW_STATUSES)[number], adminNotes: reviewNotes } })
        : await reviewLoan({ data: { id: review.id, status: reviewStatus as (typeof LOAN_REVIEW_STATUSES)[number], adminNotes: reviewNotes } });
      if (!result.ok) { toast.error(result.error); return; }
      toast.success(review.kind === "membership" ? "Membership review saved." : "Loan review saved.");
      setReview(null);
      await refresh();
    } catch {
      toast.error("The review could not be saved. Please try again.");
    } finally {
      setBusy("");
    }
  }

  async function submitPayment() {
    if (!payment || busy) return;
    setBusy(payment.id);
    try {
      const result = await recordPayment({ data: { id: payment.id, paymentMethod, paymentReference } });
      if (!result.ok) { toast.error(result.error); return; }
      toast.success(`Payment recorded at ${money(result.application.payment_amount ?? 0)}. No automatic provider confirmation was claimed.`);
      setPayment(null);
      await refresh();
    } catch {
      toast.error("The payment record could not be saved. Please try again.");
    } finally {
      setBusy("");
    }
  }

  async function viewDocument(application: Membership, document: "idFront" | "idBack" | "certificate") {
    if (busy) return;
    setBusy(application.id);
    try {
      const result = await openDocument({ data: { id: application.id, document } });
      if (!result.ok) { toast.error(result.error); return; }
      window.open(result.url, "_blank", "noopener,noreferrer");
    } catch {
      toast.error("The private document could not be opened.");
    } finally {
      setBusy("");
    }
  }

  function chooseEvent(nextKey: string) {
    const fees = data.eventFees.find((fee) => fee.event_key === nextKey);
    setEventKey(nextKey);
    void supabase.from("event_locations").select("location").eq("event_key", nextKey).maybeSingle().then(({ data: row }) => setEventLocation(row?.location ?? ""));
    setFeeForm({
      isFree: fees?.is_free ?? false,
      individual: fees?.individual_fee?.toString() ?? "",
      corporate: fees?.corporate_fee?.toString() ?? "",
      group: fees?.group_fee?.toString() ?? "",
    });
  }

  async function submitEventFees() {
    if (busy || !eventKey) return;
    setBusy(eventKey);
    const numberOrNull = (value: string) => value.trim() ? Number(value) : null;
    try {
      const result = await saveEventFees({ data: { eventKey, isFree: feeForm.isFree, individualFee: numberOrNull(feeForm.individual), corporateFee: numberOrNull(feeForm.corporate), groupFee: numberOrNull(feeForm.group) } });
      if (!result.ok) { toast.error(result.error); return; }
      toast.success(feeForm.isFree ? "Free-event registration is now open." : "Event fee settings saved. Paid registrations confirm only after verified Daraja payment.");
      await refresh();
    } catch {
      toast.error("The event fees could not be saved.");
    } finally {
      setBusy("");
    }
  }

  const reviewStatuses = review?.kind === "loan" ? LOAN_REVIEW_STATUSES : MEMBERSHIP_REVIEW_STATUSES;

  return (
    <>
      <PageHeader eyebrow="Administration" title="Membership & operations" intro="Review private applications, record evidenced payments and manage programme registrations." />
      <section className="mx-auto max-w-6xl px-5 py-8 md:py-10">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <label className="relative block w-full max-w-md"><span className="sr-only">Search memberships, EAC applications and loans</span><Search className="pointer-events-none absolute left-3 top-3.5 h-4 w-4 text-muted-foreground" /><input className={`${inputClass} mt-0 pl-9`} placeholder="Search name, business, country or reference" value={search} onChange={(event) => setSearch(event.target.value)} /></label>
        </div>

        <Tabs defaultValue="memberships">
          <TabsList className="grid h-auto w-full grid-cols-2 gap-1 sm:grid-cols-4 lg:grid-cols-8">
            <TabsTrigger className="min-h-11" value="memberships">Memberships ({data.memberships.length})</TabsTrigger>
            <TabsTrigger className="min-h-11" value="eac">EAC ({data.eacApplications.length})</TabsTrigger>
            <TabsTrigger className="min-h-11" value="loans">Loans ({data.loans.length})</TabsTrigger>
            <TabsTrigger className="min-h-11" value="events">Events ({data.eventRegistrations.length})</TabsTrigger>
            <TabsTrigger className="min-h-11" value="messages">Messages ({data.contactMessages.length})</TabsTrigger>
            <TabsTrigger className="min-h-11" value="kazi">KAZI ({data.kaziListings.length})</TabsTrigger>
            <TabsTrigger className="min-h-11" value="partners">Partners ({data.partnerApplications.length})</TabsTrigger>
            <TabsTrigger className="min-h-11" value="commissions">Commissions ({commissionApplications.length})</TabsTrigger>
          </TabsList>

          <TabsContent value="kazi" className="mt-5 grid gap-4">
            <div className="grid grid-cols-3 gap-3">{[["Listings", data.kaziListings.length], ["Opportunities", data.kaziOpportunities.length], ["Referral visits", data.kaziReferralVisits.length]].map(([label, value]) => <div key={label} className="rounded-2xl border bg-card p-4 text-center"><strong className="block font-display text-2xl text-primary">{value}</strong><span className="text-xs text-muted-foreground">{label}</span></div>)}</div>
            {data.kaziListings.length === 0 ? <Empty>No KAZI listings have been submitted.</Empty> : null}
            {data.kaziListings.filter((listing) => !term || [listing.title, listing.partner_applications?.company_name ?? "", listing.county ?? ""].some((value) => value.toLowerCase().includes(term))).map((listing) => <KaziListingReview key={listing.id} listing={listing} onSaved={refresh} />)}
            <section className="rounded-2xl border bg-card p-5"><h2 className="font-display text-xl font-bold text-primary">Verified KAZI sales &amp; commissions</h2>{data.kaziSales.length === 0 ? <p className="mt-3 text-sm text-muted-foreground">No verified KAZI sales yet.</p> : <ul className="mt-4 grid gap-3">{data.kaziSales.map((sale) => <li key={sale.id} className="grid gap-2 rounded-xl bg-secondary p-4 text-sm md:grid-cols-[1fr_auto]"><span><strong className="block text-primary">{sale.listing_title}</strong><span className="text-muted-foreground">Sale {sale.sale_reference} · {new Intl.DateTimeFormat("en-KE", { dateStyle: "medium" }).format(new Date(sale.verified_at))}</span></span><span className="font-semibold text-primary">{money(sale.sale_amount)} sale · {money(sale.commission_amount)} commission</span></li>)}</ul>}</section>
          </TabsContent>
          <TabsContent value="partners" className="mt-5 grid gap-4">
            <p className="rounded-xl bg-secondary p-4 text-sm text-muted-foreground">Approve only paid partner registrations. Approved partners appear publicly immediately; inactive, withdrawn and expired partnerships are hidden automatically.</p>
            {partnerApplications.length === 0 ? <Empty>No partner registrations match this search.</Empty> : null}
            {partnerApplications.map((application) => <PartnerDirectoryReview key={application.id} application={application} onSaved={refresh} />)}
          </TabsContent>
          <TabsContent value="commissions" className="mt-5 grid gap-4">
            {commissionApplications.length === 0 ? <Empty>No commission proposals have been received.</Empty> : null}
            {commissionApplications.map((application) => <PartnerCommissionReview key={application.id} application={application} onSaved={refresh} />)}
          </TabsContent>
          <TabsContent value="memberships" className="mt-5 grid gap-4">
            {memberships.length === 0 ? <Empty>No membership applications match this search.</Empty> : null}
            {memberships.map((application) => {
              const tier = getMembershipTier(application.membership_type);
              const active = membershipIsActive(application);
              return <article key={application.id} className="rounded-2xl border bg-card p-5 md:p-6">
                <div className="flex flex-wrap items-start justify-between gap-3"><div><h2 className="font-display text-xl font-extrabold text-primary">{application.full_name}</h2><p className="mt-1 text-xs text-muted-foreground">{application.bnak_member_number ?? `Application ${application.id.slice(0, 8).toUpperCase()}`} · {new Intl.DateTimeFormat("en-KE", { dateStyle: "medium" }).format(new Date(application.created_at))}</p></div><div className="flex flex-wrap gap-2"><StatusBadge status={application.status} />{active ? <span className="rounded-full bg-brand-green/10 px-3 py-1 text-xs font-bold text-brand-green">Active</span> : <span className="rounded-full bg-secondary px-3 py-1 text-xs font-bold text-primary">Not active</span>}</div></div>
                <dl className="mt-5 grid gap-4 text-sm sm:grid-cols-2 lg:grid-cols-3">
                  <div><dt className="font-semibold">Package</dt><dd className="mt-1 text-muted-foreground">{tier?.name ?? application.membership_type} · {money(tier?.amount ?? 0)}</dd></div>
                  <div><dt className="font-semibold">Business</dt><dd className="mt-1 text-muted-foreground">{application.registered_business_name || application.business_name || application.business_type}</dd></div>
                  <div><dt className="font-semibold">Location</dt><dd className="mt-1 text-muted-foreground">{application.estate}, {application.ward}, {application.constituency}, {application.county}</dd></div>
                  <div><dt className="font-semibold">Sex</dt><dd className="mt-1 text-muted-foreground">{application.gender ?? "Not provided"}</dd></div>
                  <div><dt className="font-semibold">Age bracket</dt><dd className="mt-1 text-muted-foreground">{application.age_group ?? "Not provided"}</dd></div>
                  <div><dt className="font-semibold">Monthly turnover</dt><dd className="mt-1 text-muted-foreground">{application.turnover_range ?? "Not provided"}</dd></div>
                  <div><dt className="font-semibold">Phone</dt><dd className="mt-1 text-muted-foreground">{application.phone}</dd></div>
                  <div><dt className="font-semibold">Email</dt><dd className="mt-1 break-words text-muted-foreground">{application.email ?? "Not provided"}</dd></div>
                  <div><dt className="font-semibold">Payment</dt><dd className="mt-1 text-muted-foreground">{application.payment_status === "recorded" ? `${money(application.payment_amount ?? 0)} · ${application.payment_method} · ${application.payment_reference}` : "No payment recorded"}</dd></div>
                </dl>
                {application.review_notes ? <p className="mt-4 rounded-lg bg-secondary p-3 text-sm"><strong>Review notes:</strong> {application.review_notes}</p> : null}
                <div className="mt-5 flex flex-wrap gap-2 border-t pt-5">
                  {application.id_front_path ? <Button size="sm" variant="outline" disabled={busy === application.id} onClick={() => void viewDocument(application, "idFront")}><FileText /> ID front</Button> : null}
                  {application.id_back_path ? <Button size="sm" variant="outline" disabled={busy === application.id} onClick={() => void viewDocument(application, "idBack")}><FileText /> ID back</Button> : null}
                  {application.certificate_path ? <Button size="sm" variant="outline" disabled={busy === application.id} onClick={() => void viewDocument(application, "certificate")}><FileText /> Certificate</Button> : null}
                  <Button size="sm" variant="outline" onClick={() => beginReview({ kind: "membership", id: application.id, name: application.full_name, status: application.status, notes: application.review_notes ?? "" }, "under_review")}>Review</Button>
                  <Button size="sm" onClick={() => beginReview({ kind: "membership", id: application.id, name: application.full_name, status: application.status, notes: application.review_notes ?? "" }, "verified")}><Check /> Verify KYC</Button>
                  <Button size="sm" variant="secondary" onClick={() => { setPayment(application); setPaymentMethod("mpesa"); setPaymentReference(application.payment_reference ?? ""); }}>Record received payment</Button>
                </div>
              </article>;
            })}
          </TabsContent>

          <TabsContent value="eac" className="mt-5 grid gap-4">
            {eacApplications.length === 0 ? <Empty>No EAC applications match this search.</Empty> : null}
            {eacApplications.map((application: EacApplication) => <article key={application.id} className="rounded-2xl border bg-card p-5 md:p-6">
              <div className="flex flex-wrap items-start justify-between gap-3"><div><h2 className="font-display text-xl font-extrabold text-primary">{application.full_name}</h2><p className="mt-1 text-xs text-muted-foreground">{application.reference} · {new Intl.DateTimeFormat("en-KE", { dateStyle: "medium" }).format(new Date(application.created_at))}</p></div><StatusBadge status={application.status} /></div>
              <dl className="mt-5 grid gap-4 text-sm sm:grid-cols-2 lg:grid-cols-3">
                <div><dt className="font-semibold">Package</dt><dd className="mt-1 text-muted-foreground">{eacPackage(application.package)?.name ?? application.package} · {money(application.fee)}</dd></div>
                <div><dt className="font-semibold">Business</dt><dd className="mt-1 text-muted-foreground">{application.business_name} · {statusLabel(application.business_type)}</dd></div>
                <div><dt className="font-semibold">Monthly turnover</dt><dd className="mt-1 text-muted-foreground">{application.turnover_range ?? "Not provided"}</dd></div>
                <div><dt className="font-semibold">Home country</dt><dd className="mt-1 text-muted-foreground">{application.nationality_country} · {application.region}, {application.town}</dd></div>
                <div><dt className="font-semibold">Kenya location</dt><dd className="mt-1 text-muted-foreground">{application.kenya_location}, {application.kenya_ward}, {application.kenya_constituency}, {application.kenya_county}</dd></div>
                <div><dt className="font-semibold">Branches in Kenya</dt><dd className="mt-1 text-muted-foreground">{application.branches}</dd></div>
                <div><dt className="font-semibold">Phone</dt><dd className="mt-1 text-muted-foreground">{application.phone}</dd></div>
                <div><dt className="font-semibold">Email</dt><dd className="mt-1 break-words text-muted-foreground">{application.email}</dd></div>
                <div><dt className="font-semibold">Payment</dt><dd className="mt-1 text-muted-foreground">{application.payment_status === "recorded" ? `Received · ${application.payment_reference ?? "Reference unavailable"}` : "No payment recorded"}</dd></div>
              </dl>
            </article>)}
          </TabsContent>

          <TabsContent value="loans" className="mt-5 grid gap-4">
            {loans.length === 0 ? <Empty>No loan applications match this search.</Empty> : null}
            {loans.map((application) => <article key={application.id} className="rounded-2xl border bg-card p-5 md:p-6">
              <div className="flex flex-wrap items-start justify-between gap-3"><div><h2 className="font-display text-xl font-extrabold text-primary">{application.full_name}</h2><p className="mt-1 text-xs text-muted-foreground">{application.application_reference ?? application.id.slice(0, 8).toUpperCase()}</p></div><StatusBadge status={application.status} /></div>
              <dl className="mt-5 grid gap-4 text-sm sm:grid-cols-2 lg:grid-cols-4"><div><dt className="font-semibold">Business</dt><dd className="mt-1 text-muted-foreground">{application.business_name}</dd></div><div><dt className="font-semibold">Requested</dt><dd className="mt-1 text-muted-foreground">{money(application.amount)}</dd></div><div><dt className="font-semibold">Repayment</dt><dd className="mt-1 text-muted-foreground">{application.months} months · {application.repayment_source}</dd></div><div><dt className="font-semibold">Location</dt><dd className="mt-1 text-muted-foreground">{application.ward}, {application.county}</dd></div></dl>
              <p className="mt-4 text-sm"><strong>Purpose:</strong> <span className="text-muted-foreground">{application.purpose}</span></p>
              {application.review_notes ? <p className="mt-4 rounded-lg bg-secondary p-3 text-sm"><strong>Review notes:</strong> {application.review_notes}</p> : null}
              <div className="mt-5 flex flex-wrap gap-2 border-t pt-5">{(["under_review", "info_requested", "sent_to_lender", "rejected"] as const).map((status) => <Button key={status} size="sm" variant={status === "sent_to_lender" ? "default" : "outline"} onClick={() => beginReview({ kind: "loan", id: application.id, name: `${application.full_name} · ${application.application_reference ?? "Loan"}`, status: application.status, notes: application.review_notes ?? "" }, status)}>{statusLabel(status)}</Button>)}</div>
            </article>)}
          </TabsContent>

          <TabsContent value="events" className="mt-5">
            <div className="rounded-2xl border bg-card p-5 md:p-6">
              <h2 className="font-display text-xl font-extrabold text-primary">Publish event-specific fees</h2>
              <p className="mt-1 text-sm text-muted-foreground">Leave every fee blank to keep registration unannounced. Paid registrations confirm only after a verified Daraja payment receipt.</p>
              <div className="mt-5 grid gap-4 md:grid-cols-2">
                <label className="text-sm font-semibold md:col-span-2">Event<select className={inputClass} value={eventKey} onChange={(event) => chooseEvent(event.target.value)}>{EVENTS.map((event) => <option key={event.date} value={event.date}>{event.title}</option>)}</select></label>
                <label className="flex min-h-11 items-center gap-3 rounded-lg bg-secondary px-4 py-3 text-sm font-semibold md:col-span-2"><input type="checkbox" className="h-5 w-5" checked={feeForm.isFree} onChange={(event) => setFeeForm({ ...feeForm, isFree: event.target.checked })} /> This event is free for every registration category</label>
                {!feeForm.isFree ? <>{([["individual", "Individual fee"], ["corporate", "Corporate fee"], ["group", "Group fee"]] as const).map(([key, label]) => <label key={key} className="text-sm font-semibold">{label} (KSh)<input type="number" min="1" max="1000000" className={inputClass} placeholder="Unavailable" value={feeForm[key]} onChange={(event) => setFeeForm({ ...feeForm, [key]: event.target.value })} /></label>)}</> : <p className="text-sm text-muted-foreground md:col-span-2">Saving will set Individual, Corporate and Group fees to KSh 0 and open free registration.</p>}
              </div>
              {currentFees ? <p className="mt-3 text-xs text-muted-foreground">Current settings: {currentFees.is_free ? "Free event" : [currentFees.individual_fee, currentFees.corporate_fee, currentFees.group_fee].some((fee) => fee !== null) ? "Paid categories configured" : "Registration unannounced"}</p> : <p className="mt-3 text-xs text-muted-foreground">Registration is currently unannounced for this event.</p>}
              <label className="mt-5 block text-sm font-semibold">Event location (optional)<input className={inputClass} placeholder="Leave blank to show no location" value={eventLocation} onChange={(event) => setEventLocation(event.target.value)} /></label>
              <Button variant="outline" className="mt-2" onClick={() => void saveLocation()}>Save location</Button>
              <Button className="mt-5" disabled={busy === eventKey} onClick={() => void submitEventFees()}>{busy === eventKey ? <Loader2 className="animate-spin" /> : <Check />} Save event settings</Button>
            </div>
            <div className="mt-5 grid gap-4">
              <h2 className="font-display text-xl font-extrabold text-primary">Event registrations</h2>
              {data.eventRegistrations.length === 0 ? <Empty>No event registrations have been received.</Empty> : null}
              {data.eventRegistrations.map((registration: EventRegistration) => {
                const receipt = data.mpesaPayments.find((payment) => payment.event_registration_id === registration.id && payment.status === "paid")?.mpesa_receipt_number;
                return <article key={registration.id} className="rounded-2xl border bg-card p-5"><div className="flex flex-wrap justify-between gap-3"><div><h3 className="font-semibold text-primary">{registration.full_name}</h3><p className="mt-1 text-sm text-muted-foreground">{EVENTS.find((event) => event.date === registration.event_key)?.title ?? registration.event_key} · {registration.category} · {registration.attendees} attendee(s)</p></div><StatusBadge status={registration.status} /></div><div className="mt-4 flex flex-wrap items-end justify-between gap-3"><p className="text-sm text-muted-foreground">{registration.email} · {registration.phone} · {money(registration.fee)}{receipt ? ` · M-Pesa ${receipt}` : ""}</p><label className="text-xs font-semibold">Status<select className={inputClass} value={registration.status} disabled={busy === registration.id} onChange={(event) => { setBusy(registration.id); void changeRegistrationStatus({ data: { id: registration.id, status: event.target.value as (typeof EVENT_REGISTRATION_STATUSES)[number] } }).then(async (result) => { if (!result.ok) toast.error(result.error); else { toast.success("Registration status saved."); await refresh(); } }).finally(() => setBusy("")); }}>{EVENT_REGISTRATION_STATUSES.map((status) => <option key={status}>{statusLabel(status)}</option>)}</select></label></div></article>;
              })}
            </div>
          </TabsContent>

          <TabsContent value="messages" className="mt-5 grid gap-4">
            {data.contactMessages.length === 0 ? <Empty>No contact messages have been received.</Empty> : null}
            {data.contactMessages.map((message: ContactMessage) => <article key={message.id} className="rounded-2xl border bg-card p-5 md:p-6"><div className="flex flex-wrap items-start justify-between gap-3"><div><h2 className="font-display text-xl font-extrabold text-primary">{message.subject}</h2><p className="mt-1 text-sm text-muted-foreground">{message.name} · {message.email}{message.phone ? ` · ${message.phone}` : ""}</p></div><StatusBadge status={message.status} /></div><p className="mt-4 whitespace-pre-wrap text-sm leading-6">{message.message}</p><div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t pt-4"><div className="flex gap-2">{message.phone ? <Button size="sm" variant="outline" asChild><a href={`https://wa.me/254${message.phone.replace(/\D/g, "").replace(/^0/, "").replace(/^254/, "")}`} target="_blank" rel="noreferrer"><MessageCircle /> WhatsApp</a></Button> : null}</div><label className="text-xs font-semibold">Status<select className={inputClass} value={message.status} disabled={busy === message.id} onChange={(event) => { setBusy(message.id); void changeMessageStatus({ data: { id: message.id, status: event.target.value as (typeof CONTACT_STATUSES)[number] } }).then(async (result) => { if (!result.ok) toast.error(result.error); else { toast.success("Message status saved."); await refresh(); } }).finally(() => setBusy("")); }}>{CONTACT_STATUSES.map((status) => <option key={status}>{statusLabel(status)}</option>)}</select></label></div></article>)}
          </TabsContent>
        </Tabs>
      </section>

      <Dialog open={!!review} onOpenChange={(open) => { if (!open && !busy) setReview(null); }}>
        <DialogContent className="w-[calc(100%-2rem)] max-w-lg">
          <DialogHeader><DialogTitle>{review?.kind === "loan" ? "Review loan application" : "Review membership"}</DialogTitle><DialogDescription>{review?.name}</DialogDescription></DialogHeader>
          <label className="text-sm font-semibold">Review status<select className={inputClass} value={reviewStatus} onChange={(event) => setReviewStatus(event.target.value)}>{reviewStatuses.map((status) => <option key={status}>{statusLabel(status)}</option>)}</select></label>
          <label className="text-sm font-semibold">Administrator notes {reviewStatus === "info_requested" ? "*" : "(optional)"}<textarea className="mt-2 min-h-32 w-full rounded-lg border bg-background p-3 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-ring/40" maxLength={2000} value={reviewNotes} onChange={(event) => setReviewNotes(event.target.value)} placeholder={reviewStatus === "info_requested" ? "Explain exactly what the applicant must provide" : "Add an internal review note"} /></label>
          {review?.kind === "loan" ? <p className="rounded-lg bg-secondary p-3 text-sm text-muted-foreground">Sending to a lender is not a loan approval. Only the lender can approve or disburse financing.</p> : <p className="rounded-lg bg-secondary p-3 text-sm text-muted-foreground">Membership becomes active only when KYC is verified and a real received payment is recorded separately.</p>}
          <DialogFooter className="gap-2"><Button variant="outline" disabled={!!busy} onClick={() => setReview(null)}>Cancel</Button><Button disabled={!!busy} onClick={() => void submitReview()}>{busy ? <Loader2 className="animate-spin" /> : <Check />} Save review</Button></DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!payment} onOpenChange={(open) => { if (!open && !busy) setPayment(null); }}>
        <DialogContent className="w-[calc(100%-2rem)] max-w-lg">
          <DialogHeader><DialogTitle>Record a received payment</DialogTitle><DialogDescription>{payment?.full_name} · {getMembershipTier(payment?.membership_type ?? "")?.name}. Use only a real reference from money already received outside this website.</DialogDescription></DialogHeader>
          <div className="rounded-lg bg-secondary p-4 font-display text-2xl font-bold text-primary">{money(getMembershipTier(payment?.membership_type ?? "")?.amount ?? 0)}</div>
          <label className="text-sm font-semibold">Payment method<select className={inputClass} value={paymentMethod} onChange={(event) => setPaymentMethod(event.target.value as PaymentMethod)}>{PAYMENT_METHODS.map((method) => <option key={method} value={method}>{method === "mpesa" ? "M-Pesa (recorded manually)" : statusLabel(method)}</option>)}</select></label>
          <label className="text-sm font-semibold">Real payment reference *<input className={inputClass} maxLength={120} value={paymentReference} onChange={(event) => setPaymentReference(event.target.value)} placeholder="For example, the M-Pesa or bank receipt reference" /></label>
          <p className="text-sm text-muted-foreground">This records reconciliation only. It does not call M-Pesa, verify a transaction online, or claim an automatic payment confirmation.</p>
          <DialogFooter className="gap-2"><Button variant="outline" disabled={!!busy} onClick={() => setPayment(null)}>Cancel</Button><Button disabled={!!busy} onClick={() => void submitPayment()}>{busy ? <Loader2 className="animate-spin" /> : <Check />} Save payment record</Button></DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
