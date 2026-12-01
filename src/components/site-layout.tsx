import { Link, useLocation, useNavigate, useRouter } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { ChevronLeft, HelpCircle, Briefcase, CalendarDays, GraduationCap, Handshake, Home, Image, Info, Landmark, Menu, MessageCircle, Package, Phone, Store, UserPlus, X } from "lucide-react";
import { useEffect, useState } from "react";

import { SITE, telHref } from "@/lib/site-data";
import bnakLogo from "@/assets/bnak-logo.png";
import { InstallAppButton, ShareAppButton } from "@/components/install-app";
import { Button } from "@/components/ui/button";
import { useAccount } from "@/components/account-context";
import { supabase } from "@/integrations/supabase/client";

const NAV = [
  { to: "/", label: "Home", hint: "Start here", Icon: Home },
  { to: "/about", label: "About", hint: "Who we are", Icon: Info },
  { to: "/services", label: "Services", hint: "How we help", Icon: Briefcase },
  { to: "/kazi", label: "BNAK KAZI", hint: "Products & opportunities", Icon: Store },
  { to: "/loans", label: "Loans", hint: "Apply for finance", Icon: Landmark },
  { to: "/biashara-monday", label: "Biashara Monday", hint: "Weekly training", Icon: GraduationCap },
  { to: "/agents", label: "Agents", hint: "Parcel & cash", Icon: Package },
  { to: "/partners", label: "Partners", hint: "Who we work with", Icon: Handshake },
  { to: "/resources", label: "Events", hint: "Join an event", Icon: CalendarDays },
  { to: "/gallery", label: "Gallery", hint: "Photos", Icon: Image },
  { to: "/faq", label: "FAQ", hint: "Quick answers", Icon: HelpCircle },
  { to: "/contact", label: "Contact", hint: "Talk to us", Icon: Phone },
] as const;

function Wordmark() {
  return (
    <Link to="/" className="flex min-w-0 shrink-0 items-center" aria-label="BNAK home">
      <img
        src={bnakLogo}
        alt="BNAK — Biashara Ndogo Association of Kenya"
        width={1508}
        height={464}
        className="h-8 w-auto sm:h-9"
      />
    </Link>
  );
}

export function SiteHeader() {
  const [open, setOpen] = useState(false);
  const { user } = useAccount();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [signingOut, setSigningOut] = useState(false);
  async function signOut() {
    setSigningOut(true);
    await queryClient.cancelQueries(); queryClient.clear();
    const { error } = await supabase.auth.signOut();
    setSigningOut(false);
    if (!error) await navigate({ to: "/auth", replace: true });
  }

  return (
    <header className="sticky top-0 z-50 border-b bg-background/92 backdrop-blur">
      <div className="brand-rule h-1 w-full" />
      <div className="mx-auto grid max-w-6xl grid-cols-[minmax(0,1fr)_auto] items-center gap-3 px-4 py-1 sm:px-5 xl:flex xl:justify-between xl:gap-4">
        <Wordmark />

        <nav className="hidden items-center gap-1 xl:flex" aria-label="Main">
          {NAV.map((item) => (
            <Link
              key={item.to}
              to={item.to}
              className="rounded-full px-2.5 py-2 text-sm font-medium text-foreground/80 transition-colors hover:bg-secondary hover:text-primary 2xl:px-3.5"
              activeOptions={{ exact: item.to === "/" }}
              activeProps={{ className: "rounded-full bg-primary px-2.5 py-2 text-sm font-bold text-primary-foreground 2xl:px-3.5" }}
            >
              {item.label}
            </Link>
          ))}
        </nav>

        <div className="flex shrink-0 items-center gap-2">
          <Button
            id="mobile-whatsapp-button"
            type="button"
            variant="outline"
            size="icon"
            className="inline-flex h-10 w-10 shrink-0 rounded-full xl:hidden"
            aria-label="WhatsApp Us"
            aria-controls="whatsapp-service-dialog"
            onClick={() => window.dispatchEvent(new Event(OPEN_WHATSAPP_EVENT))}
          >
            <MessageCircle className="h-5 w-5" aria-hidden="true" />
          </Button>
          <Button asChild variant="ghost" className="hidden xl:inline-flex"><Link to="/auth">{user ? "Account" : "Sign in"}</Link></Button>
          {user ? <Button variant="ghost" disabled={signingOut} onClick={() => void signOut()} className="hidden xl:inline-flex">Sign out</Button> : null}
          <Link
            to="/join"
            className="hidden rounded-full bg-accent px-5 py-2.5 text-sm font-semibold text-accent-foreground transition-transform hover:-translate-y-0.5 sm:inline-block"
          >
            Join BNAK
          </Link>
          <Button
            type="button"
            onClick={() => setOpen((v) => !v)}
            className="inline-flex h-11 w-11 items-center justify-center rounded-lg border xl:hidden focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
            aria-expanded={open}
            aria-controls="mobile-menu"
            aria-label={open ? "Close menu" : "Open menu"}
            variant="outline"
            size="icon"
          >
            {open ? <X className="h-5 w-5" aria-hidden="true" /> : <Menu className="h-5 w-5" aria-hidden="true" />}
          </Button>
        </div>
      </div>

      {open ? (
        <nav className="max-h-[calc(100dvh-3.5rem)] overflow-y-auto overscroll-contain border-t bg-background px-5 pb-24 xl:hidden md:pb-4" id="mobile-menu" aria-label="Mobile menu">
          <p className="pt-3 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Where would you like to go?</p>
          <ul className="grid grid-cols-2 gap-2 pt-2">
            {NAV.map(({ to, label, hint, Icon }) => (
              <li key={to}>
                <Link
                  to={to}
                  onClick={() => setOpen(false)}
                  aria-label={`Go to ${label} page: ${hint}`}
                  activeOptions={{ exact: to === "/" }}
                  className="group flex min-h-16 items-center gap-2.5 rounded-xl border bg-card p-2.5 hover:bg-secondary data-[status=active]:border-primary data-[status=active]:bg-primary data-[status=active]:text-primary-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
                  activeProps={{ "aria-current": "page" }}
                >
                  <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-secondary text-primary group-data-[status=active]:bg-primary-foreground/15 group-data-[status=active]:text-primary-foreground"><Icon className="size-5" aria-hidden="true" /></span>
                  <span className="min-w-0">
                    <span className="block text-sm font-semibold leading-tight">{label}</span>
                    <span className="block text-xs leading-tight text-muted-foreground group-data-[status=active]:text-primary-foreground/85">{hint}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
          <ul className="grid gap-1">
            <li className="pt-3">
              <Button asChild variant="outline" className="mb-2 min-h-11 w-full"><Link to="/auth" onClick={() => setOpen(false)} aria-label={user ? "Open my account" : "Sign in or create a BNAK account"}>{user ? "My account" : "Sign in / Create account"}</Link></Button>
              {user ? <Button className="mb-2 w-full" variant="outline" disabled={signingOut} aria-label="Sign out of your BNAK account" onClick={() => void signOut()}>Sign out</Button> : null}
              <Link
                to="/join"
                onClick={() => setOpen(false)}
                className="mb-2 block min-h-11 rounded-full bg-accent px-4 py-2.5 text-center text-sm font-semibold text-accent-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
                aria-label="Join BNAK: choose a membership package"
              >
                Join BNAK
              </Link>
              <InstallAppButton className="w-full" />
              <ShareAppButton className="mt-2 w-full" />
            </li>
          </ul>
        </nav>
      ) : null}
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer className="mt-24 border-t pb-20 md:pb-0 bg-primary text-primary-foreground">
      <div className="mx-auto grid max-w-6xl gap-6 px-5 py-14 md:grid-cols-[1.15fr_0.85fr_0.85fr_1.25fr] lg:gap-10 lg:grid-cols-[1.4fr_1fr_1fr_1.2fr]">
        <div className="min-w-0">
          <Link to="/" className="mb-5 inline-flex max-w-full items-center rounded-xl bg-primary-foreground px-4 py-2.5" aria-label="BNAK home">
            <img
              src={bnakLogo}
              alt="BNAK — Biashara Ndogo Association of Kenya"
              width={1508}
              height={464}
              className="h-9 w-auto max-w-full sm:h-10"
            />
          </Link>
          <p className="max-w-sm text-sm leading-6 opacity-85">
            A member association for Kenya's micro, small and medium enterprises. {SITE.tagline}.
          </p>
          <div className="mt-5 flex flex-wrap gap-2"><InstallAppButton className="border-primary-foreground/30 bg-transparent text-primary-foreground hover:bg-primary-foreground/10 hover:text-primary-foreground" /><ShareAppButton className="border-primary-foreground/30 bg-transparent text-primary-foreground hover:bg-primary-foreground/10 hover:text-primary-foreground" /></div>
        </div>

        <div className="min-w-0">
          <h2 className="font-display text-sm font-bold uppercase tracking-wider opacity-70">Explore</h2>
          <ul className="mt-4 grid gap-2 text-sm">
            <li><Link to="/auth" className="opacity-90 hover:underline">Your account</Link></li>
            {NAV.map((item) => (
              <li key={item.to}>
                <Link to={item.to} className="opacity-90 hover:opacity-100 hover:underline">
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
        </div>

        <div className="min-w-0">
          <h2 className="font-display text-sm font-bold uppercase tracking-wider opacity-70">Programmes</h2>
          <ul className="mt-4 grid gap-2 text-sm">
            <li><Link to="/services" search={{ s: "business-training" }} className="opacity-90 hover:underline">Training</Link></li>
            <li><Link to="/services" search={{ s: "access-to-finance" }} className="opacity-90 hover:underline">Finance</Link></li>
            <li><Link to="/services" search={{ s: "market-linkages" }} className="opacity-90 hover:underline">Markets</Link></li>
            <li><Link to="/services" search={{ s: "compliance-support" }} className="opacity-90 hover:underline">Compliance</Link></li>
          </ul>
        </div>

        <div className="min-w-0">
          <h2 className="font-display text-sm font-bold uppercase tracking-wider opacity-70">Reach us</h2>
          <ul className="mt-4 grid min-w-0 gap-2 text-sm [overflow-wrap:anywhere]">
            <li>
              <button type="button" onClick={() => window.dispatchEvent(new Event(OPEN_WHATSAPP_EVENT))} className="text-left hover:underline">WhatsApp {SITE.whatsapp}</button>
            </li>
            <li>
              <a href={`mailto:${SITE.infoEmail}`} className="hover:underline">{SITE.infoEmail}</a>
            </li>
            <li>
              <a href={`mailto:${SITE.email}`} className="hover:underline">{SITE.email}</a>
            </li>
            <li>
              <a href={telHref(SITE.phone)} className="hover:underline">{SITE.phone}</a>
            </li>
            <li className="opacity-75">{SITE.hours}</li>
          </ul>
        </div>
      </div>

      <div className="border-t border-primary-foreground/15">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-5 py-5 text-xs opacity-80">
          <span>© {new Date().getFullYear()} {SITE.name}. Registered association in Kenya.</span>
          <Link to="/terms" className="hover:underline">Terms &amp; Conditions</Link>
          <span>{SITE.tagline}</span>
        </div>
      </div>
    </footer>
  );
}

const TABS = [
  { to: "/", label: "Home", Icon: Home },
  { to: "/loans", label: "Loans", Icon: Landmark },
  { to: "/join", label: "Join", Icon: UserPlus },
  { to: "/kazi", label: "KAZI", Icon: Store },
  { to: "/resources", label: "Events", Icon: CalendarDays },
] as const;

/** App-style bottom tab bar for phones. */
export function MobileTabBar() {
  return (
    <nav className="fixed inset-x-0 bottom-0 z-50 border-t bg-background/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden" aria-label="Quick">
      <ul className="grid grid-cols-5">
        {TABS.map(({ to, label, Icon }) => (
          <li key={to}>
            <Link
              to={to}
              activeOptions={{ exact: to === "/" }}
              className="flex flex-col items-center gap-0.5 py-2 text-[11px] font-medium text-muted-foreground"
              activeProps={{ className: "flex flex-col items-center gap-0.5 bg-secondary py-2 text-[11px] font-bold text-primary" }}
            >
              {to === "/join" ? (
                <span className="-mt-5 flex h-11 w-11 items-center justify-center rounded-full bg-accent text-accent-foreground shadow-lg">
                  <Icon className="h-5 w-5" />
                </span>
              ) : (
                <Icon className="h-5 w-5" />
              )}
              {label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

const OPEN_WHATSAPP_EVENT = "bnak-open-whatsapp";
const WHATSAPP_SERVICES = [
  "Membership registration",
  "Coordinators Package",
  "County or National Market Partner",
  "BNAK KAZI products and referrals",
  "Membership payment (M-Pesa)",
  "Renewal or package upgrade",
  "Updating my details",
  "Business loans",
  "Parcel or cash agent",
  "Biashara Monday training",
  "Events and trade fairs",
  "EAC business registration support",
] as const;

/** Service-based WhatsApp enquiry: the visitor picks a service and the chat opens pre-filled with it. */
export function ChatWithUs() {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const show = () => setOpen(true);
    window.addEventListener(OPEN_WHATSAPP_EVENT, show);
    return () => window.removeEventListener(OPEN_WHATSAPP_EVENT, show);
  }, []);
  const number = `254${SITE.whatsapp.replace(/\D/g, "").replace(/^0/, "")}`;
  return <>
    {open ? <div id="whatsapp-service-dialog" role="dialog" aria-label="WhatsApp Us" className="fixed inset-x-4 top-[calc(3.75rem+env(safe-area-inset-top))] z-50 max-h-[calc(100dvh-9rem)] overflow-y-auto rounded-2xl border bg-card p-4 shadow-xl xl:inset-x-auto xl:right-4 xl:top-auto xl:bottom-[4.5rem] xl:w-80 xl:max-h-[70vh]">
      <div className="mb-3 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2">
        <p className="font-display font-bold text-primary">What can we help you with?</p>
        <button type="button" onClick={() => setOpen(false)} aria-label="Close" className="rounded-full p-1 hover:bg-secondary"><X className="h-5 w-5" /></button>
      </div>
      <ul className="grid gap-2">{WHATSAPP_SERVICES.map((service) => <li key={service}>
        <a href={`https://wa.me/${number}?text=${encodeURIComponent(`Hello BNAK, I would like help with: ${service}.`)}`} target="_blank" rel="noreferrer" onClick={() => setOpen(false)} className="flex min-h-11 items-center rounded-xl border px-3 text-sm font-semibold hover:border-primary hover:bg-secondary">{service}</a>
      </li>)}</ul>
    </div> : null}
    <Button
      id="desktop-whatsapp-button"
      onClick={() => setOpen((o) => !o)}
      aria-expanded={open}
      aria-controls="whatsapp-service-dialog"
      aria-label="WhatsApp Us"
      size="icon"
      className="hidden xl:fixed xl:bottom-4 xl:right-4 xl:z-40 xl:inline-flex xl:h-10 xl:w-10 xl:rounded-full xl:p-0 xl:shadow-lg"
    >
      <MessageCircle className="h-5 w-5" aria-hidden="true" />
    </Button>
  </>;
}

/** Shared Back control on every inner page; uses browser history so entered details stay in place. */
export function PageBackBar() {
  const router = useRouter();
  const pathname = useLocation({ select: (location) => location.pathname });
  if (pathname === "/" || pathname === "/admin" || pathname === "/admin/") return null;
  return <div className="mx-auto w-full max-w-6xl px-4 pt-3">
    <button type="button" onClick={() => { if (window.history.length > 1) router.history.back(); else void router.navigate({ to: "/" }); }} className="inline-flex min-h-11 items-center gap-1 rounded-full border bg-card px-4 text-sm font-semibold text-primary hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary" aria-label="Go back to the previous page">
      <ChevronLeft className="h-4 w-4" /> Back
    </button>
  </div>;
}
