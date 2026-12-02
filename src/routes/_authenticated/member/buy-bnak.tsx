import { useCallback, useEffect, useRef, useState } from "react";
import { queryOptions, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft, ImageDown, Loader2, Share2 } from "lucide-react";
import { toast } from "sonner";

import { MemberHeader } from "@/components/member-header";
import { Button } from "@/components/ui/button";
import { getMyBuyBnakProfile } from "@/lib/buy-bnak.functions";
import { buildBuyBnakAssets, buyBnakDownloadName, downloadBuyBnakBlob, type BuyBnakAssets } from "@/lib/buy-bnak-poster";
import { BUY_BNAK_COPY } from "@/lib/buy-bnak-rules";

const memberPosterQuery = queryOptions({
  queryKey: ["my-buy-bnak-profile"],
  queryFn: () => getMyBuyBnakProfile(),
});

export const Route = createFileRoute("/_authenticated/member/buy-bnak")({
  staticData: { sitemap: false },
  loader: ({ context }) => context.queryClient.ensureQueryData(memberPosterQuery),
  head: () => ({ meta: [
    { title: "My BUY BNAK Poster — Support Local, Grow Kenya" },
    { name: "description", content: "Share your personalized BNAK member poster as a PDF or PNG." },
    { property: "og:title", content: "My BUY BNAK Poster" },
    { property: "og:description", content: BUY_BNAK_COPY.message },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary_large_image" },
  ] }),
  component: MemberBuyBnak,
});

function MemberBuyBnak() {
  const { data } = useSuspenseQuery(memberPosterQuery);
  const profile = data.found ? data.profile : null;
  const [origin, setOrigin] = useState("");
  const [assets, setAssets] = useState<BuyBnakAssets | null>(null);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState("");
  const generation = useRef(0);

  useEffect(() => setOrigin(window.location.origin), []);
  useEffect(() => () => { if (assets) URL.revokeObjectURL(assets.previewUrl); }, [assets]);

  const generate = useCallback(async () => {
    if (!profile || !origin) return;
    const current = ++generation.current;
    setGenerating(true);
    setError("");
    try {
      const next = await buildBuyBnakAssets(profile, origin);
      if (current !== generation.current) {
        URL.revokeObjectURL(next.previewUrl);
        return;
      }
      setAssets(next);
    } catch (caught) {
      if (current === generation.current) setError(caught instanceof Error ? caught.message : "Your poster could not be prepared. Please try again.");
    } finally {
      if (current === generation.current) setGenerating(false);
    }
  }, [origin, profile]);

  useEffect(() => { void generate(); }, [generate]);
  useEffect(() => () => { ++generation.current; }, []);

  async function sharePoster(format: "pdf" | "png") {
    if (!assets || !profile) return;
    const blob = format === "pdf" ? assets.a4Pdf : assets.sharePng;
    const filename = buyBnakDownloadName(profile, format === "pdf" ? "a4" : "image");
    const file = new File([blob], filename, { type: blob.type });
    if (navigator.share && navigator.canShare?.({ files: [file] })) {
      try {
        await navigator.share({ files: [file], title: BUY_BNAK_COPY.title, text: assets.shareText });
        return;
      } catch (caught) {
        if (caught instanceof DOMException && caught.name === "AbortError") return;
      }
    }
    downloadBuyBnakBlob(blob, filename);
    toast.success(`Poster downloaded as ${format.toUpperCase()}.`);
  }

  const ready = Boolean(assets) && !generating;

  return <>
    <MemberHeader />
    <section className="mx-auto grid w-full max-w-6xl gap-6 px-5 py-8 md:py-10">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border bg-card p-5 sm:p-6">
        <div className="min-w-0">
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-accent">Member tools</p>
          <h1 className="mt-2 font-display text-2xl font-extrabold text-primary md:text-3xl">{BUY_BNAK_COPY.title}</h1>
        </div>
        <Link to="/member" hash="member-tools" className="inline-flex items-center gap-2 text-sm font-semibold text-primary hover:underline"><ArrowLeft className="size-4" aria-hidden="true" /> Back to member account</Link>
      </div>
      {profile ? <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="min-w-0 overflow-hidden rounded-2xl border bg-card p-4 sm:p-5">
          {assets ? <img src={assets.previewUrl} alt={`Personalized BUY BNAK poster for ${profile.businessName}`} className="mx-auto h-auto w-full max-w-2xl rounded-lg bg-card" /> : <div className="grid aspect-[4/5] w-full place-items-center rounded-lg bg-card p-8 text-center">
            <div>{error ? <ImageDown className="mx-auto h-9 w-9 text-primary" /> : <Loader2 className="mx-auto h-9 w-9 animate-spin text-primary" />}<p className="mt-4 font-semibold text-primary">{error ? "Preview unavailable" : "Preparing your poster…"}</p></div>
          </div>}
        </div>

        <div className="min-w-0 rounded-2xl border bg-card p-4 sm:p-5">
          <p className="text-sm font-bold uppercase tracking-wide text-accent">{BUY_BNAK_COPY.proud}</p>
          <h2 className="mt-2 break-words font-display text-2xl font-extrabold text-primary">{profile.businessName}</h2>
          <p className="mt-1 font-mono font-bold text-muted-foreground">{profile.memberNumber}</p>
          <p className="mt-4 text-sm leading-6 text-muted-foreground">Your QR code opens only this business’s campaign profile. It does not create a public directory or reveal your private contact and identity details.</p>

          {error ? <div className="mt-4 grid gap-2">
            <p role="alert" className="rounded-lg bg-destructive/10 p-3 text-sm text-destructive">{error}</p>
            <Button variant="outline" onClick={() => void generate()}>Try again</Button>
          </div> : null}
          <div className="mt-5 grid gap-3">
            <Button size="lg" disabled={!ready} onClick={() => void sharePoster("pdf")}><Share2 /> Share PDF</Button>
            <Button size="lg" variant="outline" disabled={!ready} onClick={() => void sharePoster("png")}><Share2 /> Share PNG</Button>
          </div>
        </div>
      </div> : <div className="rounded-2xl border bg-card p-5 sm:p-6">
        <h2 className="font-display text-xl font-extrabold text-primary">Your poster unlocks with an active membership</h2>
        <p className="mt-2 text-sm text-muted-foreground">Pay or renew your membership with M-Pesa from your member account.</p>
        <Button asChild className="mt-4"><Link to="/member" hash="member-membership">Pay or renew membership</Link></Button>
      </div>}
    </section>
  </>;
}
