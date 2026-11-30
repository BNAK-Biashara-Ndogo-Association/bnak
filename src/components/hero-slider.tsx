import { Link } from "@tanstack/react-router";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useEffect, useState } from "react";

import { SLIDES } from "@/lib/site-data";

export function HeroSlider() {
  const [i, setI] = useState(0);
  const [paused, setPaused] = useState(false);
  const n = SLIDES.length;

  useEffect(() => {
    if (paused) return;
    const t = setInterval(() => setI((x) => (x + 1) % n), 5000);
    return () => clearInterval(t);
  }, [paused, n]);

  return (
    <section
      className="relative h-[580px] overflow-hidden bg-primary min-[360px]:h-[540px] md:h-[560px]"
      aria-roledescription="carousel"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocusCapture={() => setPaused(true)}
      onBlurCapture={() => setPaused(false)}
    >
      {SLIDES.map((s, idx) => (
        <div
          key={s.title}
          className={`absolute inset-0 transition-opacity duration-700 ${idx === i ? "opacity-100" : "pointer-events-none opacity-0"}`}
          aria-hidden={idx !== i}
          inert={idx !== i}
        >
          <img
            src={s.image}
            alt={"alt" in s ? s.alt : ""}
            className="h-full w-full object-cover"
            style={{ objectPosition: "position" in s ? s.position : "50% 50%" }}
            loading={idx === 0 ? "eager" : "lazy"}
          />
          <div className="absolute inset-0 bg-gradient-to-t from-primary via-primary/70 to-primary/20 md:bg-gradient-to-r" />
          <div className="absolute inset-0 mx-auto flex max-w-6xl flex-col justify-end px-5 pb-20 md:justify-center md:pb-0">
            <p className="w-fit rounded-full bg-accent px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-accent-foreground">{s.kicker}</p>
            <h1 className="mt-3 max-w-xl font-display text-4xl font-extrabold leading-[1.05] text-primary-foreground md:text-6xl">{s.title}</h1>
            <p className="mt-4 max-w-lg text-primary-foreground/85">{s.body}</p>
            <Link to={s.cta.to} className="mt-6 w-fit rounded-full bg-accent px-7 py-3.5 text-base font-bold shadow-lg shadow-accent/30 text-accent-foreground">
              {s.cta.label}
            </Link>
          </div>
        </div>
      ))}
      <div className="absolute bottom-6 left-1/2 flex -translate-x-1/2 items-center gap-3">
        <button type="button" aria-label="Previous slide" onClick={() => setI((i - 1 + n) % n)} className="rounded-full bg-background/20 p-2 text-primary-foreground hover:bg-background/35">
          <ChevronLeft className="h-4 w-4" />
        </button>
        {SLIDES.map((s, idx) => (
          <button key={s.title} type="button" aria-label={`Slide ${idx + 1}`} onClick={() => setI(idx)} className={`h-2 rounded-full transition-all ${idx === i ? "w-7 bg-accent" : "w-2 bg-primary-foreground/50"}`} />
        ))}
        <button type="button" aria-label="Next slide" onClick={() => setI((i + 1) % n)} className="rounded-full bg-background/20 p-2 text-primary-foreground hover:bg-background/35">
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>
    </section>
  );
}
