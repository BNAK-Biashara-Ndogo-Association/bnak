import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { queryOptions, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Check, Loader2, Mail, MessageCircle, Phone, Search, X } from "lucide-react";
import { toast } from "sonner";

import { PageHeader } from "@/components/site-parts";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import type { Tables } from "@/integrations/supabase/types";
import { getParcelAgentAdminDashboard, recordAgentCashAuthorization, retryParcelAgentApproval, updateParcelAgentReview } from "@/lib/parcel-agent.functions";
import { agentServiceLabel, cashServicesActive, matchesAgentService, PARCEL_REVIEW_STATUSES, whatsappDigits } from "@/lib/parcel-agent-rules";

const dashboardQuery = queryOptions({
  queryKey: ["parcel-agent-admin-dashboard"],
  queryFn: () => getParcelAgentAdminDashboard(),
});

export const Route = createFileRoute("/_authenticated/admin/parcel-agents")({
  staticData: { sitemap: false },
  loader: ({ context }) => context.queryClient.ensureQueryData(dashboardQuery),
  head: () => ({ meta: [
    { title: "Agent Applications — BNAK Administration" },
    { name: "description", content: "Review BNAK parcel and cash agent applications and record provider authorization." },
    { property: "og:title", content: "BNAK Agent Administration" },
    { property: "og:description", content: "Review and filter parcel and cash agents by service and location." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  component: ParcelAgentAdmin,
});

type NotificationSummary = Pick<Tables<"parcel_agent_notifications">, "id" | "status" | "error" | "provider_message_id" | "created_at" | "updated_at">;
type Application = Tables<"parcel_agent_applications"> & { parcel_agent_notifications: NotificationSummary[] };
type ReviewStatus = (typeof PARCEL_REVIEW_STATUSES)[number];

const STATUS_LABELS: Record<string, string> = { new: "New", approved: "Approved", rejected: "Rejected", info_requested: "Information requested" };
const inputClass = "mt-1.5 min-h-11 w-full rounded-lg border bg-background px-3 py-2.5 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-ring/40";

function latestNotification(application: Application): NotificationSummary | undefined {
  return [...application.parcel_agent_notifications].sort((a, b) => b.created_at.localeCompare(a.created_at))[0];
}

function ParcelAgentAdmin() {
  const { data } = useSuspenseQuery(dashboardQuery);
  const queryClient = useQueryClient();
  const updateReview = useServerFn(updateParcelAgentReview);
  const retryApproval = useServerFn(retryParcelAgentApproval);
  const authorizeCash = useServerFn(recordAgentCashAuthorization);
  const [service, setService] = useState("all");
  const [authorizationApplication, setAuthorizationApplication] = useState<Application | null>(null);
  const [providerName, setProviderName] = useState("");
  const [authorizationReference, setAuthorizationReference] = useState("");
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("all");
  const [county, setCounty] = useState("all");
  const [constituency, setConstituency] = useState("all");
  const [ward, setWard] = useState("all");
  const [reviewApplication, setReviewApplication] = useState<Application | null>(null);
  const [reviewStatus, setReviewStatus] = useState<ReviewStatus>("approved");
  const [notes, setNotes] = useState("");
  const [busy, setBusy] = useState("");

  if (!data.authorized) {
    return (
      <section className="mx-auto max-w-2xl px-5 py-16 text-center">
        <h1 className="font-display text-3xl font-extrabold text-primary">Administrator access required</h1>
        <p className="mt-3 text-muted-foreground">This account cannot view agent applications. Ask the BNAK system administrator to grant access.</p>
      </section>
    );
  }

  const applications = data.applications as Application[];
  const options = (values: string[]) => [...new Set(values)].sort((a, b) => a.localeCompare(b));
  const counties = options(applications.map((application) => application.county));
  const constituencies = options(applications.map((application) => application.constituency));
  const wards = options(applications.map((application) => application.ward));
  const term = search.trim().toLowerCase();
  const filtered = applications.filter((application) => {
    const matchesTerm = !term || [application.full_name, application.phone, application.email ?? "", application.business_name ?? "", application.id].some((value) => value.toLowerCase().includes(term));
    return matchesTerm && matchesAgentService(application, service) && (status === "all" || application.status === status) && (county === "all" || application.county === county) && (constituency === "all" || application.constituency === constituency) && (ward === "all" || application.ward === ward);
  });

  function openReview(application: Application, nextStatus: ReviewStatus) {
    setReviewApplication(application);
    setReviewStatus(nextStatus);
    setNotes(application.admin_notes ?? "");
  }

  async function submitReview() {
    if (!reviewApplication || busy) return;
    setBusy(reviewApplication.id);
    const result = await updateReview({ data: { id: reviewApplication.id, status: reviewStatus, adminNotes: notes } });
    setBusy("");
    if (!result.ok) {
      toast.error(result.error);
      return;
    }
    if ("notification" in result && !result.notification.ok) toast.warning(`Application approved, but WhatsApp was not sent: ${result.notification.error}`);
    else if ("notification" in result) toast.success("Application approved and WhatsApp accepted for delivery.");
    else toast.success("Application review saved.");
    setReviewApplication(null);
    await queryClient.invalidateQueries({ queryKey: dashboardQuery.queryKey });
  }

  async function resend(application: Application) {
    if (busy) return;
    setBusy(application.id);
    const result = await retryApproval({ data: { id: application.id } });
    setBusy("");
    if (!result.ok) toast.error(result.error);
    else if (!result.notification.ok) toast.warning(result.notification.error);
    else toast.success("WhatsApp accepted the approval message for delivery.");
    await queryClient.invalidateQueries({ queryKey: dashboardQuery.queryKey });
  }

  async function saveAuthorization() {
    if (!authorizationApplication || busy) return;
    setBusy(authorizationApplication.id);
    try {
      const result = await authorizeCash({ data: { id: authorizationApplication.id, providerName, authorizationReference } });
      if (!result.ok) { toast.error(result.error); return; }
      toast.success("Provider authorization recorded. Cash services are authorized.");
      setAuthorizationApplication(null);
      await queryClient.invalidateQueries({ queryKey: dashboardQuery.queryKey });
    } catch {
      toast.error("Provider authorization could not be saved. Please try again.");
    } finally {
      setBusy("");
    }
  }

  return (
    <>
      <PageHeader eyebrow="Administration" title="Agent applications" intro="Review parcel and cash applicants. Cash services require separate provider authorization." />
      <section className="mx-auto max-w-6xl px-5 py-10">
        <div className="mb-5 flex justify-end"><Button variant="outline" asChild><Link to="/admin/operations">Membership & operations</Link></Button></div>
        <div className="rounded-2xl border bg-card p-4 md:p-5">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            <label className="text-sm font-semibold sm:col-span-2 lg:col-span-2">Search applicants
              <span className="relative block"><Search className="pointer-events-none absolute left-3 top-4 h-4 w-4 text-muted-foreground" /><input aria-label="Search applicants" className={`${inputClass} pl-9`} placeholder="Name, phone, business or reference" value={search} onChange={(event) => setSearch(event.target.value)} /></span>
            </label>
            <label className="text-sm font-semibold">Status<select className={inputClass} value={status} onChange={(event) => setStatus(event.target.value)}><option value="all">All statuses</option><option value="new">New</option><option value="approved">Approved</option><option value="info_requested">Information requested</option><option value="rejected">Rejected</option></select></label>
            <label className="text-sm font-semibold">Service<select aria-label="Filter by service" className={inputClass} value={service} onChange={(event) => setService(event.target.value)}><option value="all">All services</option><option value="parcel">Parcel services</option><option value="cash">Cash services</option><option value="both">Both Parcel and Cash</option><option value="pickup">Parcel pickup</option><option value="delivery">Parcel delivery</option><option value="cash_in">Cash-in</option><option value="cash_out">Cash-out</option></select></label>
            <label className="text-sm font-semibold">County<select className={inputClass} value={county} onChange={(event) => setCounty(event.target.value)}><option value="all">All counties</option>{counties.map((value) => <option key={value}>{value}</option>)}</select></label>
            <label className="text-sm font-semibold">Constituency<select className={inputClass} value={constituency} onChange={(event) => setConstituency(event.target.value)}><option value="all">All constituencies</option>{constituencies.map((value) => <option key={value}>{value}</option>)}</select></label>
            <label className="text-sm font-semibold">Ward<select className={inputClass} value={ward} onChange={(event) => setWard(event.target.value)}><option value="all">All wards</option>{wards.map((value) => <option key={value}>{value}</option>)}</select></label>
          </div>
        </div>

        <p className="mt-6 text-sm text-muted-foreground" role="status">Showing {filtered.length} of {applications.length} applications</p>
        {filtered.length === 0 ? <div className="mt-4 rounded-2xl border bg-card p-8 text-center text-muted-foreground">No agent applications match these filters.</div> : null}

        <div className="mt-4 grid gap-4">
          {filtered.map((application) => {
            const notification = latestNotification(application);
            return (
              <article key={application.id} data-application-id={application.id} className="rounded-2xl border bg-card p-5 md:p-6">
                <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3">
                  <div className="min-w-0">
                    <h2 className="truncate font-display text-xl font-extrabold text-primary">{application.full_name}</h2>
                    <p className="mt-1 text-xs text-muted-foreground">Reference {application.id.slice(0, 8).toUpperCase()} · {new Intl.DateTimeFormat("en-KE", { dateStyle: "medium" }).format(new Date(application.created_at))}</p>
                  </div>
                  <span className={`shrink-0 rounded-full px-3 py-1 text-xs font-bold ${application.status === "approved" ? "bg-brand-green/10 text-brand-green" : application.status === "rejected" ? "bg-destructive/10 text-destructive" : "bg-secondary text-primary"}`}>{STATUS_LABELS[application.status]}</span>
                </div>

                <dl className="mt-5 grid gap-x-6 gap-y-4 text-sm sm:grid-cols-2 lg:grid-cols-3">
                  <div><dt className="font-semibold">Service</dt><dd className="mt-1 text-muted-foreground">{agentServiceLabel(application)}</dd></div>
                  <div><dt className="font-semibold">Location</dt><dd className="mt-1 text-muted-foreground">{application.location}, {application.ward}, {application.constituency}, {application.county}</dd></div>
                  <div><dt className="font-semibold">Premises</dt><dd className="mt-1 text-muted-foreground">{application.premises_type}{application.business_name ? ` · ${application.business_name}` : ""}</dd></div>
                  <div><dt className="font-semibold">Operating hours</dt><dd className="mt-1 text-muted-foreground">{application.operating_hours}</dd></div>
                  <div><dt className="font-semibold">Phone</dt><dd className="mt-1 text-muted-foreground">{application.phone}</dd></div>
                  <div><dt className="font-semibold">Email</dt><dd className="mt-1 break-words text-muted-foreground">{application.email || "Not provided"}</dd></div>
                </dl>
                {application.service_category !== "parcel" ? <p className="mt-4 rounded-lg bg-secondary p-3 text-sm"><strong>Cash services:</strong> {cashServicesActive(application) ? `Authorized by ${application.cash_provider_name} · Reference ${application.cash_authorization_reference}` : "Inactive — awaiting provider authorization. Administrator approval alone does not activate cash services."}</p> : null}
                {application.admin_notes ? <p className="mt-5 rounded-lg bg-secondary p-3 text-sm"><strong>Administrator notes:</strong> {application.admin_notes}</p> : null}

                <div className="mt-5 flex flex-wrap gap-2">
                  <Button size="sm" variant="outline" asChild><a href={`tel:+${whatsappDigits(application.phone)}`}><Phone /> Call</a></Button>
                  <Button size="sm" variant="outline" asChild><a href={`https://wa.me/${whatsappDigits(application.phone)}?text=${encodeURIComponent(`Hello ${application.full_name}, BNAK is contacting you about agent application ${application.id.slice(0, 8).toUpperCase()}.`)}`} target="_blank" rel="noreferrer"><MessageCircle /> WhatsApp</a></Button>
                  {application.email ? <Button size="sm" variant="outline" asChild><a href={`mailto:${application.email}`}><Mail /> Email</a></Button> : null}
                </div>

                <div className="mt-5 flex flex-wrap gap-2 border-t pt-5">
                  <Button size="sm" disabled={busy === application.id} onClick={() => openReview(application, "approved")}><Check /> Approve</Button>
                  <Button size="sm" variant="outline" disabled={busy === application.id} onClick={() => openReview(application, "info_requested")}>Request information</Button>
                  <Button size="sm" variant="outline" disabled={busy === application.id} onClick={() => openReview(application, "rejected")}><X /> Reject</Button>
                  {application.status === "approved" && application.service_category !== "parcel" && !cashServicesActive(application) ? <Button size="sm" variant="secondary" disabled={!!busy} onClick={() => { setAuthorizationApplication(application); setProviderName(""); setAuthorizationReference(""); }}>Record provider authorization</Button> : null}
                  {application.status === "approved" && notification && ["pending", "failed"].includes(notification.status) ? <Button size="sm" variant="secondary" disabled={busy === application.id} onClick={() => void resend(application)}>{busy === application.id ? <Loader2 className="animate-spin" /> : <MessageCircle />} Retry approval WhatsApp</Button> : null}
                </div>
                {application.status === "approved" ? <p className={`mt-3 text-xs ${notification?.status === "failed" ? "text-destructive" : "text-muted-foreground"}`}>{notification ? `WhatsApp: ${notification.status}${notification.error ? ` — ${notification.error}` : ""}` : "No approval WhatsApp has been recorded."}</p> : null}
              </article>
            );
          })}
        </div>
      </section>

      <Dialog open={!!reviewApplication} onOpenChange={(open) => { if (!open && !busy) setReviewApplication(null); }}>
        <DialogContent className="w-[calc(100%-2rem)] max-w-lg">
          <DialogHeader>
            <DialogTitle>{reviewStatus === "approved" ? "Approve application" : reviewStatus === "rejected" ? "Reject application" : "Request additional information"}</DialogTitle>
            <DialogDescription>{reviewApplication?.full_name} · {reviewApplication ? agentServiceLabel(reviewApplication) : ""}</DialogDescription>
          </DialogHeader>
          <label className="text-sm font-semibold">Administrator notes {reviewStatus === "info_requested" ? "*" : "(optional)"}
            <textarea aria-label="Administrator review notes" className="mt-2 min-h-32 w-full rounded-lg border bg-background p-3 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-ring/40" maxLength={2000} placeholder={reviewStatus === "info_requested" ? "Explain exactly what the applicant must provide" : "Add a short internal note"} value={notes} onChange={(event) => setNotes(event.target.value)} />
          </label>
          {reviewStatus === "approved" ? <p className="rounded-lg bg-secondary p-3 text-sm text-muted-foreground">Approval starts a WhatsApp confirmation with verification, service-area setup and onboarding instructions. Delivery requires the approved WhatsApp Business connection and template.</p> : null}
          {reviewStatus === "approved" && reviewApplication?.service_category !== "parcel" ? <p className="text-sm font-semibold text-primary">Cash remains inactive until you record actual provider authorization separately.</p> : null}
          <DialogFooter className="gap-2">
            <Button variant="outline" disabled={!!busy} onClick={() => setReviewApplication(null)}>Cancel</Button>
            <Button disabled={!!busy} onClick={() => void submitReview()}>{busy ? <Loader2 className="animate-spin" /> : null}Save review</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!authorizationApplication} onOpenChange={(open) => { if (!open && !busy) setAuthorizationApplication(null); }}>
        <DialogContent className="w-[calc(100%-2rem)] max-w-lg">
          <DialogHeader><DialogTitle>Record provider authorization</DialogTitle><DialogDescription>Only record authorization already issued by the cash-service provider for {authorizationApplication?.full_name}. This does not request approval from the provider.</DialogDescription></DialogHeader>
          <label className="text-sm font-semibold">Provider name *<input className={inputClass} maxLength={120} value={providerName} onChange={(event) => setProviderName(event.target.value)} /></label>
          <label className="text-sm font-semibold">Provider authorization reference *<input className={inputClass} maxLength={200} value={authorizationReference} onChange={(event) => setAuthorizationReference(event.target.value)} /></label>
          <DialogFooter className="gap-2"><Button variant="outline" disabled={!!busy} onClick={() => setAuthorizationApplication(null)}>Cancel</Button><Button disabled={!!busy} onClick={() => void saveAuthorization()}>{busy ? <Loader2 className="animate-spin" /> : null}Save provider authorization</Button></DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
