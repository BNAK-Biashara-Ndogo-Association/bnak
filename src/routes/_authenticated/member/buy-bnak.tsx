import { useCallback, useEffect, useRef, useState } from "react";
import { queryOptions, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Download, ImageDown, Loader2, MessageCircle, RefreshCw, Share2, Sticker } from "lucide-react";
import { toast } from "sonner";

import { PageHeader } from "@/components/site-parts";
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

  if (!profile) return <>
    <PageHeader eyebrow="BUY BNAK" title="Your poster unlocks with an active membership" intro="Only paid, verified members with an active (not expired) membership get a BUY BNAK poster. Pay or renew from your account." />
    <section className="mx-auto max-w-xl px-5 py-10 text-center">
      <p className="rounded-2xl bg-secondary p-5 text-muted-foreground">No active paid membership is linked to this account. If your membership expired, renew it with M-Pesa to unlock your poster.</p>
      <Button asChild size="lg" className="mt-6 h-12 rounded-full"><Link to="/member">Pay or renew membership</Link></Button>
    </section>
  </>;

  const shareUrl = origin ? buyBnakProfileUrl(origin, profile.memberNumber) : "";
  const whatsappText = origin ? buyBnakShareText(profile, shareUrl) : BUY_BNAK_COPY.title;
  const ready = Boolean(assets) && !generating;

  return <>
    <PageHeader eyebrow="My member campaign" title={BUY_BNAK_COPY.title} intro="Your poster is prepared automatically from your saved registration. No typing or design work needed." />
    <section className="mx-auto max-w-6xl px-5 py-8 md:py-10">
      <div className="grid items-start gap-7 lg:grid-cols-[minmax(0,1.2fr)_minmax(300px,0.8fr)]">
        <div className="overflow-hidden rounded-2xl border bg-secondary p-3 shadow-sm sm:p-5">
          {assets ? <img src={assets.previewUrl} alt={`Personalized BUY BNAK poster for ${profile.businessName}`} className="mx-auto h-auto w-full max-w-2xl rounded-lg bg-card" /> : <div className="grid aspect-[4/5] w-full place-items-center rounded-lg bg-card p-8 text-center">
            <div>{generating ? <Loader2 className="mx-auto h-9 w-9 animate-spin text-primary" /> : <ImageDown className="mx-auto h-9 w-9 text-primary" />}<p className="mt-4 font-semibold text-primary">{generating ? "Preparing your poster, PDFs and QR code…" : "Your personalized preview will appear here."}</p></div>
          </div>}
        </div>

        <div className="rounded-2xl border bg-card p-5 md:p-6">
          <p className="text-sm font-bold uppercase tracking-wide text-accent">{BUY_BNAK_COPY.proud}</p>
          <h2 className="mt-2 break-words font-display text-2xl font-extrabold text-primary">{profile.businessName}</h2>
          <p className="mt-1 font-mono font-bold text-muted-foreground">{profile.memberNumber}</p>
          <p className="mt-4 text-sm leading-6 text-muted-foreground">Your QR code opens only this business’s campaign profile. It does not create a public directory or reveal your private contact and identity details.</p>

          {error ? <p role="alert" className="mt-4 rounded-lg bg-destructive/10 p-3 text-sm text-destructive">{error}</p> : null}
          <div className="mt-5 grid gap-3">
            <Button size="lg" className="h-12 w-full rounded-full" disabled={generating} onClick={() => void generate()}>{generating ? <Loader2 className="animate-spin" /> : <RefreshCw />} Generate My Poster</Button>
            <Button size="lg" variant="accent" className="h-12 w-full rounded-full" disabled={!ready} onClick={() => { if (assets) downloadBuyBnakBlob(assets.a4Pdf, buyBnakDownloadName(profile, "a4")); }}><Download /> Download A4 PDF</Button>
            <Button size="lg" variant="outline" className="h-12 w-full rounded-full" disabled={!ready} onClick={() => { if (assets) downloadBuyBnakBlob(assets.stickerPdf, buyBnakDownloadName(profile, "sticker")); }}><Sticker /> Window Sticker PDF</Button>
            <Button size="lg" variant="outline" className="h-12 w-full rounded-full" disabled={!ready} onClick={() => { if (assets) downloadBuyBnakBlob(assets.sharePng, buyBnakDownloadName(profile, "image")); }}><ImageDown /> Download Shareable Image</Button>
            <Button asChild size="lg" className="h-12 w-full rounded-full"><a href={`https://wa.me/?text=${encodeURIComponent(whatsappText)}`} target="_blank" rel="noreferrer"><MessageCircle /> Share on WhatsApp</a></Button>
            <Button size="lg" variant="secondary" className="h-12 w-full rounded-full" disabled={!ready} onClick={shareImage}><Share2 /> Share to Other Apps</Button>
          </div>
          <p className="mt-4 text-xs leading-5 text-muted-foreground">A4 is 210 × 297 mm and the square window sticker is 148 × 148 mm, both prepared at 300 DPI. WhatsApp receives your campaign message and QR profile link; attach the downloaded image when posting. Other supported apps can receive the image directly.</p>
          <p className="mt-3 text-xs leading-5 text-muted-foreground">Campaign materials use your saved registration and do not confirm payment, verification or membership activation.</p>
        </div>
      </div>
    </section>
  </>;
}
