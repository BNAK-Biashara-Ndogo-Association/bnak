import { useEffect, useRef, useState } from "react";
import { KaziChatThread } from "@/components/kazi-chat";
import { Link } from "@tanstack/react-router";
import { useQuery, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { ArrowRight, BriefcaseBusiness, CheckCircle2, Copy, MapPin, Phone, MessageCircle, Share2, ShieldCheck, ShoppingBag, Store, Users, Wrench, Lock } from "lucide-react";
import { toast } from "sonner";

import { useAccount } from "@/components/account-context";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { getKaziChat, getKaziPartnerContact, getMemberKaziCommissions, getMyKaziDashboard, getPublicKaziListings, joinKaziOpportunity, trackKaziReferral } from "@/lib/kazi.functions";
import { filterKaziListings, KAZI_CATEGORIES, KAZI_CONTACT_CHANNELS, kaziContactHref, kaziCommissionLabel, kaziReferralUrl } from "@/lib/kazi-rules";
import farmersHarvest from "@/assets/kenyan-farmers-harvest.jpg.asset.json";
import juaKali from "@/assets/jua-kali-artisan.jpg.asset.json";
import tailorShop from "@/assets/kenyan-tailor-shop.jpg.asset.json";
import { COUNTIES } from "@/lib/site-data";
import honey from "@/assets/kazi-sample-honey.jpg.asset.json";
import delivery from "@/assets/kazi-sample-delivery.jpg.asset.json";

const money = (value: number) => `KSh ${value.toLocaleString("en-KE", { maximumFractionDigits: 2 })}`;
type Listing = Omit<Awaited<ReturnType<typeof getPublicKaziListings>>["listings"][number], "stock_quantity" | "price_unit" | "availability" | "service_details" | "county"> & { commission_type?: string; commission_value?: number; stock_quantity: number | null; price_unit: string | null; availability: string | null; service_details: string | null; county: string | null };
type Contact = { company_name: string; contact_person: string; contact_position: string; phone: string; email: string; channels: { type: "whatsapp" | "phone" | "sms" | "email"; value: string }[] };

const sampleBase = { partner_tier: "county", created_at: "", stock_quantity: null, price_unit: null, availability: null, service_details: null };
const SAMPLE_LISTINGS: Listing[] = [
  { ...sampleBase, id: "sample-goods-hamper", title: "Fresh Farm Vegetable Hamper", kind: "product", description: "Fresh Kenyan sukuma wiki, spinach, tomatoes, onions and seasonal produce packed for family or restaurant orders.", price: 1500, commission_type: "percentage", commission_value: 10, partner_name: "Shamba Fresh Growers", county: "Nakuru", imageUrl: farmersHarvest.url, stock_quantity: 120, price_unit: "per hamper" },
  { ...sampleBase, id: "sample-goods-honey", title: "Pure Baringo Honey, 500 g", kind: "product", description: "Raw, unblended honey from Baringo beekeepers, packed in sealed glass jars for shops, supermarkets and households.", price: 650, commission_type: "fixed", commission_value: 60, partner_name: "Asali Bora Co-op", partner_tier: "national", county: null, imageUrl: honey.url, stock_quantity: 300, price_unit: "per jar" },
  { ...sampleBase, id: "sample-goods-jiko", title: "Jua Kali Energy-Saving Jiko", kind: "product", description: "Hand-made metal cooking stove with a ceramic liner that uses up to 40% less charcoal. Ideal for homes and food kiosks.", price: 2200, commission_type: "percentage", commission_value: 8, partner_name: "Kisumu Jua Kali Works", county: "Kisumu", imageUrl: juaKali.url, stock_quantity: 45, price_unit: "per piece" },
  { ...sampleBase, id: "sample-service-delivery", title: "Same-Day Boda Parcel Delivery", kind: "service", description: "Reliable same-day delivery of parcels and stock from wholesalers to shops, with SMS confirmation on drop-off.", price: 250, commission_type: "fixed", commission_value: 30, partner_name: "Haraka Riders", county: "Mombasa", imageUrl: delivery.url, availability: "Mon–Sat, 7am–8pm", service_details: "Within 15 km of Mombasa town · up to 20 kg" },
  { ...sampleBase, id: "sample-service-tailoring", title: "Uniform & Branded Wear Tailoring", kind: "service", description: "Custom school uniforms, staff shirts and branded aprons made to measure for schools, salons and small businesses.", price: 1200, commission_type: "percentage", commission_value: 12, partner_name: "Mshonaji Studio", partner_tier: "national", county: null, imageUrl: tailorShop.url, availability: "Orders taken daily · 5–7 day turnaround", service_details: "Price per garment · minimum order 10 pieces" },
];
const SAMPLE_IDS = new Set(SAMPLE_LISTINGS.map((item) => item.id));

export function KaziMarketplace({ referral = "" }: { referral?: string | undefined }) {
  const { data } = useSuspenseQuery({ queryKey: ["public-kazi-listings"], queryFn: () => getPublicKaziListings() });
  const { user, loading } = useAccount();
  const queryClient = useQueryClient();
  const dashboard = useQuery({ queryKey: ["my-kazi-dashboard"], queryFn: () => getMyKaziDashboard(), enabled: !!user });
  const track = useServerFn(trackKaziReferral);
  const join = useServerFn(joinKaziOpportunity);
  const getContact = useServerFn(getKaziPartnerContact);
  const tracked = useRef("");
  const [referredListing, setReferredListing] = useState<string | null>(null);
  const [busy, setBusy] = useState("");
  const [message, setMessage] = useState("");
  const [contact, setContact] = useState<{ listing: Listing; details: Contact } | null>(null);
  const [joined, setJoined] = useState<Record<string, string>>({});
  const [category, setCategory] = useState<"product" | "service">("product");
  const [search, setSearch] = useState("");
  const [maxPrice, setMaxPrice] = useState("");
  const [location, setLocation] = useState("");
  const [inStockOnly, setInStockOnly] = useState(false);
  const [availabilityText, setAvailabilityText] = useState("");
  const [chatListing, setChatListing] = useState<Listing | null>(null);
  const chat = useQuery({ queryKey: ["kazi-chat", chatListing?.id], queryFn: () => getKaziChat({ data: { listingId: chatListing!.id } }), enabled: !!chatListing });
  const viewed = useRef(new Set<string>());
  const observer = useRef<IntersectionObserver | null>(null);

  useEffect(() => {
    const term = search.trim();
    if (term.length < 2) return;
    const timer = window.setTimeout(() => window.__lovableEvents?.track?.("project.kazi_search", { category, term_length: term.length }), 1200);
    return () => window.clearTimeout(timer);
  }, [search, category]);

  function trackFilter(filter: string) {
    window.__lovableEvents?.track?.("project.kazi_filter_applied", { filter, category });
  }

  useEffect(() => {
    observer.current = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        const id = (entry.target as HTMLElement).dataset["listingId"];
        if (!entry.isIntersecting || !id || viewed.current.has(id)) continue;
        viewed.current.add(id);
        window.__lovableEvents?.track?.("project.kazi_listing_viewed", { listing_kind: (entry.target as HTMLElement).dataset["kind"] ?? "unknown", is_sample: id.startsWith("sample-") });
      }
    }, { threshold: 0.5 });
    document.querySelectorAll<HTMLElement>("[data-listing-id]").forEach((el) => observer.current?.observe(el));
    return () => observer.current?.disconnect();
  });

  useEffect(() => {
    if (!referral || tracked.current === referral) return;
    tracked.current = referral;
    void track({ data: { code: referral } }).then((result) => {
      if (result.ok) setReferredListing(result.listingId);
    }).catch(() => { /* Browsing remains available if a referral cannot be recorded. */ });
  }, [referral, track]);

  async function participate(listing: Listing) {
    if (busy) return;
    setBusy(listing.id); setMessage("");
    try {
      const result = await join({ data: { listingId: listing.id } });
      if (!result.ok) { setMessage(result.message); return; }
      setJoined((current) => ({ ...current, [listing.id]: result.referralCode }));
      window.__lovableEvents?.track?.("project.kazi_opportunity_joined", { listing_kind: listing.kind });
      toast.success("Opportunity joined. Your unique referral link is ready.");
      await queryClient.invalidateQueries({ queryKey: ["my-kazi-dashboard"] });
    } catch { setMessage("We could not join this opportunity. Please try again."); }
    finally { setBusy(""); }
  }

  async function showContact(listing: Listing) {
    if (busy) return;
    setBusy(`contact-${listing.id}`); setMessage("");
    try {
      const result = await getContact({ data: { listingId: listing.id } });
      if (!result.ok) { setMessage(result.message); return; }
      setContact({ listing, details: result.contact });
      window.__lovableEvents?.track?.("project.kazi_partner_contact_viewed", { listing_kind: listing.kind });
    } catch { setMessage("Partner contacts could not be loaded. Please try again."); }
    finally { setBusy(""); }
  }

  function copyCode(code: string) {
    const url = kaziReferralUrl(window.location.origin, code);
    void navigator.clipboard.writeText(url).then(() => toast.success("Referral link copied.")).catch(() => toast.error(url));
  }

  const opportunities = dashboard.data?.opportunities ?? [];
  const memberActive = dashboard.data?.memberActive === true;
  const commissionQuery = useQuery({ queryKey: ["member-kazi-commissions"], queryFn: () => getMemberKaziCommissions(), enabled: !!user && memberActive });
  const commissionFor = (listing: Listing): string | null => {
    if (!memberActive) return null;
    if (SAMPLE_IDS.has(listing.id) && listing.commission_type && listing.commission_value) return kaziCommissionLabel(listing.commission_type, listing.commission_value);
    const row = commissionQuery.data?.commissions.find((item) => item.listingId === listing.id);
    return row ? kaziCommissionLabel(row.type, row.value) : null;
  };
  const termsFor = (listing: Listing) => memberActive ? commissionQuery.data?.commissions.find((item) => item.listingId === listing.id) : undefined;
  const memberGate = !user
    ? { text: "Register or log in as an active BNAK member to see commissions, partner contacts and join.", to: "/auth" as const, label: "Log in or register" }
    : { text: "Activate or renew your BNAK membership to see commissions, partner contacts and join.", to: "/join" as const, label: "Activate or renew membership" };
  const allAdverts = [...data.listings, ...SAMPLE_LISTINGS];
  const locations = [...COUNTIES];
  const adverts = filterKaziListings(allAdverts, { kind: category, search, maxPrice: maxPrice ? Number(maxPrice) : null, location, inStockOnly, availability: availabilityText });

  return <>
    <section className="px-5 pt-6">
      <div className="relative mx-auto max-w-6xl overflow-hidden rounded-3xl bg-primary text-primary-foreground shadow-xl">
        <div className="brand-rule h-2" />
        <div className="dot-field absolute inset-0 opacity-20" />
        <div className="relative grid gap-8 p-6 py-10 md:grid-cols-[1.25fr_0.75fr] md:p-10 md:py-14">
          <div>
            <p className="inline-flex items-center gap-2 rounded-full bg-primary-foreground/15 px-4 py-2 text-xs font-extrabold uppercase tracking-[0.18em]"><BriefcaseBusiness className="h-4 w-4" /> BNAK KAZI</p>
            <h1 className="mt-5 max-w-3xl font-display text-4xl font-extrabold leading-tight md:text-6xl">Local products. Real opportunities. Shared earnings.</h1>
            <p className="mt-5 max-w-2xl text-base leading-7 text-primary-foreground/85 md:text-lg">Discover approved products and services from BNAK County and National Partners. Active members can join opportunities, share unique referral links and track confirmed commissions.</p>
            <div className="mt-7 flex flex-wrap gap-3">
              <Button asChild size="lg" variant="accent" className="h-12"><a href="#opportunities">Browse opportunities <ArrowRight /></a></Button>
              <Button asChild size="lg" variant="outline" className="h-12 border-primary-foreground/40 bg-transparent text-primary-foreground hover:bg-primary-foreground/10 hover:text-primary-foreground"><Link to="/member/kazi">My KAZI dashboard</Link></Button>
            </div>
          </div>
          <div className="grid content-center gap-3">
            {[["Approved offers", "Every listing is reviewed by BNAK", ShieldCheck], ["Member referrals", "A unique code for every opportunity", Share2], ["Verified results", "Partners confirm sales and commissions", CheckCircle2]].map(([title, body, Icon]) => {
              const FeatureIcon = Icon as typeof ShieldCheck;
              return <div key={title as string} className="flex items-center gap-4 rounded-2xl bg-primary-foreground/10 p-4"><span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-primary-foreground/15"><FeatureIcon className="h-5 w-5" /></span><span><strong className="block">{title as string}</strong><span className="text-sm text-primary-foreground/75">{body as string}</span></span></div>;
            })}
          </div>
        </div>
      </div>
    </section>

    <section className="mx-auto grid max-w-6xl gap-3 px-5 py-8 sm:grid-cols-3" aria-label="How BNAK KAZI works">
      {[["1", "Browse", "Compare goods, services, prices and locations."], ["2", "Participate", "Active BNAK members unlock contacts and a unique referral link."], ["3", "Earn", "Track referral visits, verified sales and commission amounts."]].map(([number, title, body]) => <article key={number} className="rounded-2xl border bg-card p-5"><span className="font-display text-3xl font-extrabold text-accent">{number}</span><h2 className="mt-2 font-display text-xl font-bold text-primary">{title}</h2><p className="mt-1 text-sm leading-6 text-muted-foreground">{body}</p></article>)}
    </section>

    <section id="opportunities" className="mx-auto max-w-6xl scroll-mt-24 px-5 pb-10">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div><p className="text-sm font-bold uppercase tracking-wide text-accent">Approved marketplace</p><h2 className="mt-1 font-display text-3xl font-extrabold text-primary md:text-4xl">Products &amp; services</h2><p className="mt-2 max-w-2xl text-muted-foreground">Public browsing is open. Partner contacts and participation unlock for active BNAK members.</p></div>
        {user ? <Button asChild variant="outline"><Link to="/member/kazi">My referrals &amp; commissions <ArrowRight /></Link></Button> : <Button asChild variant="outline"><Link to="/auth" search={{ kazi: "1" }}>Sign in to participate</Link></Button>}
      </div>

      {!loading && !user ? <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-secondary p-4"><p className="text-sm text-primary"><Users className="mr-2 inline h-5 w-5" /> Sign in with an active BNAK membership to access contacts and participate.</p><Button asChild size="sm"><Link to="/auth" search={{ kazi: "1" }}>Sign in or create account</Link></Button></div> : null}
      {user && dashboard.data && !memberActive ? <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-secondary p-4"><p className="text-sm text-primary">Your account is signed in. Active paid BNAK membership is required for contacts and referrals.</p><Button asChild size="sm"><Link to="/join">Activate membership</Link></Button></div> : null}
      {message ? <p role="alert" className="mt-5 rounded-xl border border-destructive/30 bg-destructive/10 p-4 text-sm text-destructive">{message}</p> : null}
      {data.error ? <p role="alert" className="mt-5 text-destructive">{data.error}</p> : null}

      <div role="tablist" aria-label="Marketplace categories" className="mt-7 grid grid-cols-2 gap-2 rounded-2xl bg-secondary p-1.5 sm:inline-grid sm:w-96">
        {KAZI_CATEGORIES.map((item) => <button key={item.kind} role="tab" type="button" aria-selected={category === item.kind} onClick={() => { setCategory(item.kind); trackFilter("category"); }} className={`flex h-12 items-center justify-center gap-2 rounded-xl text-sm font-extrabold tracking-wide transition ${category === item.kind ? "bg-primary text-primary-foreground shadow" : "text-primary hover:bg-card"}`}>{item.kind === "product" ? <ShoppingBag className="h-4 w-4" /> : <Wrench className="h-4 w-4" />}{item.label}</button>)}
      </div>
      <div className="mt-4 grid gap-3 rounded-2xl border bg-card p-4 sm:grid-cols-2 lg:grid-cols-4">
        <label className="text-sm font-semibold sm:col-span-2 lg:col-span-4">Search<input type="search" className="mt-1 h-11 w-full rounded-xl border bg-background px-3" placeholder="Search by name, description, partner or county" value={search} onChange={(event) => setSearch(event.target.value)} /></label>
        <label className="text-sm font-semibold">Maximum price (KSh)<input type="number" min="0" inputMode="numeric" className="mt-1 h-11 w-full rounded-xl border bg-background px-3" value={maxPrice} onChange={(event) => setMaxPrice(event.target.value)} onBlur={() => { if (maxPrice) trackFilter("max_price"); }} /></label>
        <label className="text-sm font-semibold">County<select className="mt-1 h-11 w-full rounded-xl border bg-background px-3" value={location} onChange={(event) => { setLocation(event.target.value); if (event.target.value) trackFilter("location"); }}><option value="">All Kenya (47 counties)</option>{locations.map((item) => <option key={item} value={item}>{item}</option>)}</select></label>
        {category === "product" ? <label className="flex items-center gap-2 self-end pb-3 text-sm font-semibold"><input type="checkbox" className="h-5 w-5" checked={inStockOnly} onChange={(event) => { setInStockOnly(event.target.checked); if (event.target.checked) trackFilter("in_stock"); }} /> In stock only</label> : <label className="text-sm font-semibold">Service availability<input className="mt-1 h-11 w-full rounded-xl border bg-background px-3" placeholder="e.g. Sat, daily, evening" value={availabilityText} onChange={(event) => setAvailabilityText(event.target.value)} onBlur={() => { if (availabilityText.trim()) trackFilter("availability"); }} /></label>}
        <Button type="button" variant="outline" className="self-end" onClick={() => { setSearch(""); setMaxPrice(""); setLocation(""); setInStockOnly(false); setAvailabilityText(""); }}>Clear filters</Button>
      </div>
      {adverts.length === 0 ? <p className="mt-6 rounded-2xl bg-secondary p-4 text-sm text-primary">No listings match these filters. Try clearing some filters.</p> : null}
      <div className="mt-7 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {adverts.map((listing) => {
          const isSample = SAMPLE_IDS.has(listing.id);
          const existingCode = joined[listing.id] ?? opportunities.find((item) => item.listing_id === listing.id)?.referral_code;
          return <article id={`kazi-${listing.id}`} key={listing.id} data-listing-id={listing.id} data-kind={listing.kind} className={`group flex flex-col overflow-hidden rounded-3xl border bg-card shadow-sm transition hover:-translate-y-1 hover:shadow-lg ${referredListing === listing.id ? "ring-2 ring-accent" : ""}`}>
            <div className="relative aspect-[4/3] overflow-hidden bg-secondary">
              {listing.imageUrl ? <img src={listing.imageUrl} alt={listing.title} className="h-full w-full object-cover transition duration-300 group-hover:scale-105" loading="lazy" /> : <div className="grid h-full place-items-center text-primary"><ShoppingBag className="h-14 w-14" /></div>}
              <span className="absolute left-3 top-3 rounded-full bg-background/95 px-3 py-1 text-xs font-extrabold tracking-wide text-primary">{listing.kind === "product" ? "GOODS" : "SERVICES"}</span>
              {referredListing === listing.id ? <span className="absolute right-3 top-3 rounded-full bg-accent px-3 py-1 text-xs font-bold text-accent-foreground">Referred offer</span> : null}
            </div>
            <div className="flex flex-1 flex-col p-5">
              <p className="text-xs font-bold uppercase tracking-wide text-muted-foreground">{listing.partner_name}</p>
              <h3 className="mt-1 font-display text-2xl font-extrabold text-primary">{listing.title}</h3>
              <p className="mt-2 line-clamp-3 text-sm leading-6 text-muted-foreground">{listing.description}</p>
              <div className="mt-4 flex items-center gap-2 text-sm text-muted-foreground"><MapPin className="h-4 w-4 shrink-0 text-primary" />{listing.county ? `${listing.county} County` : "All 47 counties"}</div>
              {listing.kind === "product" ? <dl className="mt-3 grid grid-cols-2 gap-2 text-xs"><div className="rounded-xl bg-secondary p-2"><dt className="text-muted-foreground">In stock</dt><dd className="font-bold text-primary">{listing.stock_quantity ?? "Ask partner"}</dd></div><div className="rounded-xl bg-secondary p-2"><dt className="text-muted-foreground">Unit</dt><dd className="font-bold text-primary">{listing.price_unit ?? "Per item"}</dd></div></dl> : <dl className="mt-3 grid gap-2 text-xs"><div className="rounded-xl bg-secondary p-2"><dt className="text-muted-foreground">Availability</dt><dd className="font-bold text-primary">{listing.availability ?? "Ask partner"}</dd></div><div className="rounded-xl bg-secondary p-2"><dt className="text-muted-foreground">Service details</dt><dd className="font-bold text-primary">{listing.service_details ?? "Ask partner"}</dd></div></dl>}
              <div className="mt-4 flex flex-wrap items-end justify-between gap-2"><p className="font-display text-2xl font-extrabold text-primary">{money(listing.price)}{listing.kind === "product" && listing.price_unit ? <span className="ml-1 text-sm font-semibold text-muted-foreground">{listing.price_unit}</span> : null}</p>{commissionFor(listing) ? <p className="rounded-full bg-brand-green/10 px-3 py-1 text-xs font-bold text-primary">{commissionFor(listing)}</p> : <p className="inline-flex items-center gap-1 rounded-full bg-secondary px-3 py-1 text-xs font-bold text-muted-foreground"><Lock className="h-3 w-3" /> Commission for members</p>}</div>
              <div className="mt-5 grid gap-2 border-t pt-4">
                {isSample ? <p className="rounded-xl bg-secondary p-3 text-xs leading-5 text-primary"><ShieldCheck className="mr-2 inline h-4 w-4" /> Contact this partner through BNAK on WhatsApp or the Contact page.</p> : !memberActive ? (loading || (user && !dashboard.data) ? null : <div className="rounded-xl bg-secondary p-3 text-xs leading-5 text-primary"><p><Lock className="mr-1 inline h-4 w-4" /> {memberGate.text}</p><Button asChild size="sm" className="mt-2 w-full">{memberGate.to === "/auth" ? <Link to="/auth" search={{ kazi: "1" }}>{memberGate.label}</Link> : <Link to="/join">{memberGate.label}</Link>}</Button></div>) : <>
                  {termsFor(listing)?.salesVerification || termsFor(listing)?.paymentTerms ? <dl className="grid gap-1 rounded-xl bg-secondary p-3 text-xs">{termsFor(listing)?.salesVerification ? <div><dt className="font-semibold text-primary">Sales verification</dt><dd className="text-muted-foreground">{termsFor(listing)?.salesVerification}</dd></div> : null}{termsFor(listing)?.paymentTerms ? <div><dt className="font-semibold text-primary">Commission payment</dt><dd className="text-muted-foreground">{termsFor(listing)?.paymentTerms}</dd></div> : null}</dl> : null}
                  <Button onClick={() => setChatListing(listing)}><MessageCircle /> Chat with Partner</Button>
                  <Button variant="outline" disabled={busy === `contact-${listing.id}`} onClick={() => void showContact(listing)}><Phone /> View partner contacts</Button>
                  {existingCode ? <div className="rounded-xl bg-secondary p-3"><p className="text-xs font-semibold text-muted-foreground">Your referral code</p><p className="mt-1 font-mono font-bold text-primary">{existingCode}</p><Button size="sm" variant="ghost" className="mt-1 px-0" onClick={() => copyCode(existingCode)}><Copy /> Copy referral link</Button></div> : <Button variant="secondary" disabled={busy === listing.id} onClick={() => void participate(listing)}><Share2 /> Join this opportunity</Button>}
                </>}
              </div>
            </div>
          </article>;
        })}
      </div>
    </section>

    <Dialog open={!!contact} onOpenChange={(open) => { if (!open) setContact(null); }}>
      <DialogContent className="w-[calc(100%-2rem)] max-w-md">
        <DialogHeader><DialogTitle>{contact?.details.company_name}</DialogTitle><DialogDescription>Private partner contact for {contact?.listing.title}. Available to active BNAK members.</DialogDescription></DialogHeader>
        {contact ? <dl className="grid gap-3 text-sm"><div><dt className="font-semibold">Contact person</dt><dd className="text-muted-foreground">{contact.details.contact_person} · {contact.details.contact_position}</dd></div><div><dt className="font-semibold">Phone</dt><dd><a className="text-primary underline" href={`tel:${contact.details.phone}`}>{contact.details.phone}</a></dd></div><div><dt className="font-semibold">Email</dt><dd><a className="break-all text-primary underline" href={`mailto:${contact.details.email}`}>{contact.details.email}</a></dd></div>{contact.details.channels.length ? <div><dt className="font-semibold">Preferred contact options</dt><dd className="mt-1 flex flex-wrap gap-2">{contact.details.channels.map((c) => <a key={c.type} className="rounded-full border px-3 py-1 text-primary underline" href={kaziContactHref(c)} target={c.type === "whatsapp" ? "_blank" : undefined} rel="noreferrer">{KAZI_CONTACT_CHANNELS.find((o) => o.type === c.type)?.label}: {c.value}</a>)}</dd></div> : null}</dl> : null}
        {contact ? <Button onClick={() => { setChatListing(contact.listing); setContact(null); }}><MessageCircle /> Chat with Partner</Button> : null}
      </DialogContent>
    </Dialog>

    <Dialog open={!!chatListing} onOpenChange={(open) => { if (!open) setChatListing(null); }}>
      <DialogContent className="w-[calc(100%-2rem)] max-w-md">
        <DialogHeader><DialogTitle>Chat with Partner</DialogTitle><DialogDescription>{chatListing?.title} · {chatListing?.partner_name}. Replies appear here and in My KAZI.</DialogDescription></DialogHeader>
        {chatListing && chat.data ? <KaziChatThread listingId={chatListing.id} memberId={null} userId={chat.data.userId} messages={chat.data.messages.filter((m) => m.member_id === chat.data.userId)} onSent={() => queryClient.invalidateQueries({ queryKey: ["kazi-chat"] })} /> : <p className="text-sm text-muted-foreground">Loading…</p>}
      </DialogContent>
    </Dialog>
  </>;
}
