import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";

import { SERVICES } from "@/lib/site-data";

export function PageHeader({
  eyebrow,
  title,
  intro,
}: {
  eyebrow: string;
  title: string;
  intro: ReactNode;
}) {
  return (
    <section className="border-b bg-secondary">
      <div className="mx-auto max-w-6xl px-5 py-14 md:py-20">
        <p className="text-xs font-bold uppercase tracking-[0.2em] text-accent">{eyebrow}</p>
        <h1 className="mt-3 max-w-3xl font-display text-4xl font-extrabold leading-tight text-primary md:text-5xl">
          {title}
        </h1>
        <p className="mt-4 max-w-2xl text-lg text-muted-foreground">{intro}</p>
      </div>
    </section>
  );
}

export function Section({
  id,
  title,
  kicker,
  children,
  className = "",
}: {
  id?: string;
  title?: string;
  kicker?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section id={id} className={`mx-auto max-w-6xl scroll-mt-28 px-5 py-16 ${className}`}>
      {title ? (
        <>
          <h2 className="font-display text-3xl font-extrabold text-primary md:text-4xl">{title}</h2>
          {kicker ? <p className="mt-3 max-w-2xl text-muted-foreground">{kicker}</p> : null}
        </>
      ) : null}
      {children}
    </section>
  );
}

export function JoinBand({
  title = "Ready to join the association?",
  body = "Individual traders and coordinators join from KSh 350 (non-refundable KYC fee). Tell us about your business and a county officer will call you within two working days.",
}: {
  title?: string;
  body?: string;
}) {
  return (
    <section className="mx-auto max-w-6xl px-5">
      <div className="dot-field rounded-2xl border bg-card p-8 md:p-12">
        <div className="flex flex-col items-start justify-between gap-6 md:flex-row md:items-center">
          <div className="max-w-xl">
            <h2 className="font-display text-2xl font-extrabold text-primary md:text-3xl">{title}</h2>
            <p className="mt-3 text-muted-foreground">{body}</p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link
              to="/join"
              className="rounded-full bg-accent px-6 py-3 font-semibold text-accent-foreground transition-transform hover:-translate-y-0.5"
            >
              Become a member
            </Link>
            <Link
              to="/contact"
              className="rounded-full border border-primary/30 px-6 py-3 font-semibold text-primary hover:bg-secondary"
            >
              Talk to us first
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}

export function ServiceAnchorNav() {
  return (
    <nav className="sticky top-[55px] z-30 border-b bg-background/92 backdrop-blur" aria-label="Programmes">
      <div className="mx-auto flex max-w-6xl flex-wrap gap-2 px-5 py-3">
        {SERVICES.map((s) => (
          <a
            key={s.slug}
            href={`#${s.slug}`}
            className="rounded-full border px-3.5 py-1.5 text-xs font-semibold text-primary hover:bg-secondary"
          >
            {s.title}
          </a>
        ))}
      </div>
    </nav>
  );
}
