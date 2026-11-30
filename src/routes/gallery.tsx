import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";

import { PageHeader, Section } from "@/components/site-parts";
import { GALLERY } from "@/lib/site-data";

export const Route = createFileRoute("/gallery")({
  staticData: { sitemap: true },
  head: () => ({ meta: [
    { title: "BNAK Gallery — Kenyan MSME Events & Trade Fairs" },
    { name: "description", content: "Photos from BNAK trade fairs, trainings and youth, women and agribusiness programmes supporting small businesses across Kenya." },
    { property: "og:title", content: "BNAK Gallery — Kenyan MSME Events & Trade Fairs" },
    { property: "og:description", content: "Photos from BNAK trade fairs, trainings and youth, women and agribusiness programmes supporting small businesses across Kenya." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary_large_image" },
  ] }),
  component: Gallery,
});

function Gallery() {
  const cats = ["All", ...new Set(GALLERY.map((g) => g.category))];
  const [cat, setCat] = useState("All");
  const items = GALLERY.filter((g) => cat === "All" || g.category === cat);
  return (
    <>
      <PageHeader eyebrow="Gallery" title="BNAK in action" intro="Exhibitions, trainings, youth, women and farmers' programmes across Kenya." />
      <Section>
        <div className="flex gap-2 overflow-x-auto pb-2">
          {cats.map((c) => (
            <button key={c} type="button" onClick={() => setCat(c)} className={`shrink-0 rounded-full border px-4 py-1.5 text-sm font-semibold ${c === cat ? "bg-primary text-primary-foreground" : "bg-card text-primary"}`}>
              {c}
            </button>
          ))}
        </div>
        <div className="mt-6 grid grid-cols-2 gap-3 md:grid-cols-3">
          {items.map((g, i) => (
            <figure key={g.caption + i} className="group overflow-hidden rounded-2xl border bg-card">
              <img src={g.src} alt={g.caption} loading="lazy" className="aspect-square w-full object-cover transition-transform duration-500 group-hover:scale-105" />
              <figcaption className="p-3">
                <div className="text-sm font-semibold text-primary">{g.caption}</div>
                <div className="text-xs text-muted-foreground">{g.category} · {g.date}</div>
              </figcaption>
            </figure>
          ))}
        </div>
      </Section>
    </>
  );
}
