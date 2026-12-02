import { useCallback, useEffect, useRef, useState } from "react";
import { queryOptions, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft, Download, ImageDown, Loader2, MessageCircle, RefreshCw, Share2, Sticker } from "lucide-react";
import { toast } from "sonner";

import { MemberHeader } from "@/components/member-header";
import { Button } from "@/components/ui/button";
import { getMyBuyBnakProfile } from "@/lib/buy-bnak.functions";
import { buildBuyBnakAssets, buyBnakDownloadName, downloadBuyBnakBlob, type BuyBnakAssets } from "@/lib/buy-bnak-poster";
import { BUY_BNAK_COPY, buyBnakShareText, buyBnakProfileUrl } from "@/lib/buy-bnak-rules";

const memberPosterQuery = queryOptions({
  queryKey: ["my-buy-bnak-profile"],
  queryFn: () => getMyBuyBnakProfile(),
});

export const Route = createFileRoute("/_authenticated/member/buy-bnak")({
  staticData: { sitemap: false },
  loader: ({ context }) => context.queryClient.ensureQueryData(memberPosterQuery),
  head: () => ({ meta: [
    { title: "My BUY BNAK Poster — Support Local, Grow Kenya" },
    { name: "description", content: "Generate your personalized BNAK member poster, window sticker and shareable campaign image." },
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

  function shareImage() {
    if (!assets || !profile) return;
    const file = new File([assets.sharePng], buyBnakDownloadName(profile, "image"), { type: "image/png" });
    if (navigator.canShare?.({ files: [file] })) {
      navigator.share({ files: [file], title: BUY_BNAK_COPY.title, text: assets.shareText }).catch((caught: unknown) => {
        if (caught instanceof DOMException && caught.name === "AbortError") return;
        toast.error("Sharing was unavailable. Download the image instead.");
      });
    } else if (navigator.share) {
      navigator.share({ title: BUY_BNAK_COPY.title, text: assets.shareText, url: assets.profileUrl }).catch((caught: unknown) => {
        if (caught instanceof DOMException && caught.name === "AbortError") return;
        toast.error("Sharing was unavailable. Download the image instead.");
      });
    } else {
      downloadBuyBnakBlob(assets.sharePng, buyBnakDownloadName(profile, "image"));
      toast.success("Shareable image downloaded.");
    }
  }

  const shareUrl = origin && profile ? buyBnakProfileUrl(origin, profile.memberNumber) : "";
  const whatsappText = profile && shareUrl ? buyBnakShareText(profile, shareUrl) : BUY_BNAK_COPY.title;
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
            <div>{generating ? <Loader2 className="mx-auto h-9 w-9 animate-spin text-primary" /> : <ImageDown className="mx-auto h-9 w-9 text-primary" />}<p className="mt-4 font-semibold text-primary">{generating ? "Preparing your poster, PDFs and QR code…" : "Your personalized preview will appear here."}</p></div>
          </div>}
        </div>

        <div className="min-w-0 rounded-2xl border bg-card p-4 sm:p-5">
          <p className="text-sm font-bold uppercase tracking-wide text-accent">{BUY_BNAK_COPY.proud}</p>
          <h2 className="mt-2 break-words font-display text-2xl font-extrabold text-primary">{profile.businessName}</h2>
          <p className="mt-1 font-mono font-bold text-muted-foreground">{profile.memberNumber}</p>
          <p className="mt-4 text-sm leading-6 text-muted-foreground">Your QR code opens only this business’s campaign profile. It does not create a public directory or reveal your private contact and identity details.</p>

          {error ? <p role="alert" className="mt-4 rounded-lg bg-destructive/10 p-3 text-sm text-destructive">{error}</p> : null}
          <div className="mt-5 grid gap-3">
            <Button size="lg" className="min-h-11 w-full whitespace-normal" disabled={generating} onClick={() => void generate()}>{generating ? <Loader2 className="animate-spin" /> : <RefreshCw />} Generate My Poster</Button>
            <Button size="lg" variant="accent" className="min-h-11 w-full whitespace-normal" disabled={!ready} onClick={() => { if (assets) downloadBuyBnakBlob(assets.a4Pdf, buyBnakDownloadName(profile, "a4")); }}><Download /> Download A4 PDF</Button>
            <Button size="lg" variant="outline" className="min-h-11 w-full whitespace-normal" disabled={!ready} onClick={() => { if (assets) downloadBuyBnakBlob(assets.stickerPdf, buyBnakDownloadName(profile, "sticker")); }}><Sticker /> Window Sticker PDF</Button>
            <Button size="lg" variant="outline" className="min-h-11 w-full whitespace-normal" disabled={!ready} onClick={() => { if (assets) downloadBuyBnakBlob(assets.sharePng, buyBnakDownloadName(profile, "image")); }}><ImageDown /> Download Shareable Image</Button>
            <Button asChild size="lg" className="min-h-11 w-full whitespace-normal"><a href={`https://wa.me/?text=${encodeURIComponent(whatsappText)}`} target="_blank" rel="noreferrer"><MessageCircle /> Share on WhatsApp</a></Button>
            <Button size="lg" variant="secondary" className="min-h-11 w-full whitespace-normal" disabled={!ready} onClick={shareImage}><Share2 /> Share to Other Apps</Button>
          </div>
          <p className="mt-4 text-xs leading-5 text-muted-foreground">A4 is 210 × 297 mm and the square window sticker is 148 × 148 mm, both prepared at 300 DPI. WhatsApp receives your campaign message and QR profile link; attach the downloaded image when posting. Other supported apps can receive the image directly.</p>
          <p className="mt-3 text-xs leading-5 text-muted-foreground">Campaign materials use your saved registration and do not confirm payment, verification or membership activation.</p>
        </div>
      </div> : <div className="rounded-2xl border bg-card p-5 sm:p-6">
        <h2 className="font-display text-xl font-extrabold text-primary">Your poster unlocks with an active membership</h2>
        <p className="mt-2 text-sm text-muted-foreground">Pay or renew your membership with M-Pesa from your member account.</p>
        <Button asChild className="mt-4"><Link to="/member" hash="member-membership">Pay or renew membership</Link></Button>
      </div>}
    </section>
  </>;
}
