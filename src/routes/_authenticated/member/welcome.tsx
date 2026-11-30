import { useEffect, useState } from "react";
import { queryOptions, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Award, Check, CheckCircle2, Download, ExternalLink, Loader2, QrCode, ShoppingBag } from "lucide-react";
import { toast } from "sonner";

import { PageHeader } from "@/components/site-parts";
import { MembershipCard } from "@/components/membership-card";
import { Button } from "@/components/ui/button";
import { getMembershipWelcome } from "@/lib/registration.functions";
import { buyBnakProfilePath, buyBnakProfileUrl } from "@/lib/buy-bnak-rules";
import { createMembershipCertificate, downloadCertificate } from "@/lib/membership-certificate";

const welcomeQuery = (application?: string) => queryOptions({
  queryKey: ["membership-welcome", application ?? "me"],
  queryFn: () => getMembershipWelcome({ data: application ? { applicationId: application } : {} }),
});

export const Route = createFileRoute("/_authenticated/member/welcome")({
  staticData: { sitemap: false },
  validateSearch: (search: Record<string, unknown>): { application?: string } =>
    typeof search["application"] === "string" && /^[0-9a-f-]{36}$/i.test(search["application"]) ? { application: search["application"] } : {},
  loaderDeps: ({ search }) => ({ application: search.application }),
  loader: ({ context, deps }) => context.queryClient.ensureQueryData(welcomeQuery(deps.application)),
  head: () => ({ meta: [
    { title: "Welcome to BNAK — Your Active Membership" },
    { name: "description", content: "Welcome to the BNAK family. Access your active member number, certificate, BUY BNAK poster, QR profile and membership benefits." },
    { property: "og:title", content: "Welcome to BNAK — Your Active Membership" },
    { property: "og:description", content: "Your BNAK membership is active. Access your member number, certificate, poster, QR profile and eligible benefits." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  component: MembershipWelcome,
});

function MembershipWelcome() {
  const { application } = Route.useSearch();
  const { data } = useSuspenseQuery(welcomeQuery(application));
  const [qr, setQr] = useState("");
  const [downloading, setDownloading] = useState(false);
  const member = data.found ? data.member : null;

  useEffect(() => {
    let current = true;
    setQr("");
    if (member) {
      const url = buyBnakProfileUrl(window.location.origin, member.memberNumber);
      void import("qrcode").then(({ toDataURL }) => toDataURL(url, {
        width: 440,
        margin: 2,
      })).then((source) => { if (current) setQr(source); }).catch(() => { /* the QR profile link remains available */ });
    }
    return () => { current = false; };
  }, [member?.memberNumber]);

  if (!member) return <>
    <PageHeader eyebrow="Membership" title="Your activation is not available yet" intro="This welcome screen unlocks after complete KYC and a verified membership payment." />
    <section className="mx-auto max-w-xl px-5 py-10 text-center">
      <p className="rounded-2xl bg-secondary p-5 text-sm text-muted-foreground">Open your account to continue registration, pay, or renew an expired membership.</p>
      <Button asChild className="mt-6 h-12"><Link to="/auth">Open my account</Link></Button>
    </section>
  </>;

  async function certificate() {
    if (!member || downloading) return;
    setDownloading(true);
    try {
      const pdf = await createMembershipCertificate({
        holderName: member.fullName,
        packageName: member.category,
        feeKes: member.feeKes,
        number: member.memberNumber,
        country: "Kenya",
        scheme: "Kenya Membership",
        businessName: member.businessName,
      });
      downloadCertificate(pdf, member.memberNumber);
      toast.success("Your membership certificate has been downloaded.");
    } catch {
      toast.error("Your certificate could not be prepared. Please try again.");
    } finally {
      setDownloading(false);
    }
  }

  return <>
    <PageHeader eyebrow="Welcome to BNAK" title={`Karibu, ${member.fullName.split(" ")[0]}!`} intro="Your membership is active, and your member tools are ready below." />
    <section className="mx-auto max-w-5xl px-5 py-8 md:py-10">
      <div className="rounded-2xl border-2 border-brand-green bg-brand-green/10 p-5 text-center shadow-sm md:p-7">
        <CheckCircle2 className="mx-auto h-12 w-12 text-brand-green" aria-hidden="true" />
        <h2 className="mt-4 font-display text-2xl font-extrabold leading-snug text-primary md:text-3xl">🎉 Congratulations and welcome to Biashara Ndogo Association of Kenya (BNAK)! Your membership is now active. We are delighted to have you as part of the BNAK family.</h2>
      </div>

      <div className="mt-6 grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="grid gap-6">
          <section aria-label="Active membership details" className="rounded-2xl border bg-card p-5 md:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div><p className="text-xs font-bold uppercase tracking-wide text-muted-foreground">Permanent membership number</p><p className="mt-1 break-words font-mono text-2xl font-extrabold text-accent">{member.memberNumber}</p></div>
              <span className="rounded-full bg-brand-green px-4 py-2 text-sm font-extrabold text-primary-foreground">ACTIVE</span>
            </div>
            <dl className="mt-5 grid gap-3 text-sm sm:grid-cols-2">
              <div className="rounded-xl bg-secondary p-4"><dt className="font-semibold text-muted-foreground">Category</dt><dd className="mt-1 font-bold text-primary">{member.category}</dd></div>
              <div className="rounded-xl bg-secondary p-4"><dt className="font-semibold text-muted-foreground">Valid until</dt><dd className="mt-1 font-bold text-primary">{new Intl.DateTimeFormat("en-KE", { dateStyle: "long" }).format(new Date(member.expiresAt))}</dd></div>
            </dl>
            <div className="mt-5"><MembershipCard name={member.fullName} number={member.memberNumber} active /></div>
          </section>

          <section aria-label="Your member tools" className="rounded-2xl border bg-card p-5 md:p-6">
            <h2 className="font-display text-xl font-extrabold text-primary">Your certificate, poster and QR profile</h2>
            <p className="mt-1 text-sm text-muted-foreground">Download, print and share your official member materials.</p>
            <div className="mt-5 grid gap-3 sm:grid-cols-2">
              <Button size="lg" className="h-auto min-h-14 whitespace-normal" onClick={() => void certificate()} disabled={downloading}>{downloading ? <Loader2 className="animate-spin" /> : <Download />} Download membership certificate</Button>
              <Button asChild size="lg" variant="accent" className="h-auto min-h-14 whitespace-normal"><Link to="/member/buy-bnak"><ShoppingBag /> Open my BUY BNAK poster</Link></Button>
              <Button asChild size="lg" variant="outline" className="h-auto min-h-14 whitespace-normal sm:col-span-2"><a href={buyBnakProfilePath(member.memberNumber)} target="_blank" rel="noreferrer"><ExternalLink /> Open my live QR profile</a></Button>
            </div>
          </section>

          <section aria-label="Eligible membership benefits" className="rounded-2xl border bg-card p-5 md:p-6">
            <h2 className="flex items-center gap-2 font-display text-xl font-extrabold text-primary"><Award /> Your eligible benefits</h2>
            <ul className="mt-4 grid gap-3 sm:grid-cols-2">
              {member.benefits.map((benefit) => <li key={benefit} className="flex items-start gap-2 rounded-xl bg-secondary p-3 text-sm"><Check className="mt-0.5 h-4 w-4 shrink-0 text-brand-green" /> {benefit}</li>)}
            </ul>
          </section>
        </div>

        <aside className="rounded-2xl border bg-card p-5 text-center lg:sticky lg:top-24">
          <QrCode className="mx-auto h-7 w-7 text-primary" />
          <h2 className="mt-2 font-display text-xl font-extrabold text-primary">My QR profile</h2>
          <p className="mt-2 text-sm text-muted-foreground">Scan to view {member.businessName}, membership number, location and live ACTIVE status.</p>
          {qr ? <img src={qr} alt={`QR code for ${member.memberNumber}`} className="mx-auto mt-4 w-full max-w-64 rounded-xl border bg-card p-2" /> : <div className="mx-auto mt-4 grid aspect-square w-full max-w-64 place-items-center rounded-xl bg-secondary"><Loader2 className="animate-spin text-primary" aria-label="Preparing QR code" /></div>}
          <p className="mt-3 break-words font-mono text-sm font-bold text-primary">{member.memberNumber}</p>
        </aside>
      </div>
      <div className="mt-7 text-center"><Button asChild variant="outline" className="h-12"><Link to="/auth">Go to my BNAK account</Link></Button></div>
    </section>
  </>;
}
