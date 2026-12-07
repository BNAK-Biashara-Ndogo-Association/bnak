import { SITE, telHref } from "@/lib/site-data";

export const SITE_ORIGIN = "https://biasharandogo.com";

const socialImages = {
  logo: { file: "/bnak-icon-512.png", alt: "BNAK logo", width: 512, height: 512 },
  market: { file: "/hero-market.jpg", alt: "Small business traders at a Kenyan market", width: 1312, height: 1199 },
  tradeFair: { file: "/trade-fair.jpg", alt: "Kenyan small business trade fair", width: 1536, height: 1024 },
  training: { file: "/training.jpg", alt: "Small business training in Kenya", width: 1536, height: 1024 },
  finance: { file: "/finance.jpg", alt: "A small business savings group in Kenya", width: 1536, height: 1024 },
};

type PageSeo = {
  path: `/${string}`;
  title: string;
  description: string;
  image?: keyof typeof socialImages;
  type?: "website" | "profile";
};

export function pageSeo({ path, title, description, image, type = "website" }: PageSeo) {
  const url = `${SITE_ORIGIN}${path}`;
  const preview = socialImages[image ?? "logo"];
  const imageUrl = `${SITE_ORIGIN}${preview.file}`;

  return {
    links: [{ rel: "canonical", href: url }],
    meta: [
      { title },
      { name: "description", content: description },
      { property: "og:type", content: type },
      { property: "og:site_name", content: SITE.shortName },
      { property: "og:locale", content: "en_KE" },
      { property: "og:url", content: url },
      { property: "og:title", content: title },
      { property: "og:description", content: description },
      { name: "twitter:card", content: image ? "summary_large_image" : "summary" },
      { name: "twitter:title", content: title },
      { name: "twitter:description", content: description },
      { property: "og:image", content: imageUrl },
      { property: "og:image:width", content: String(preview.width) },
      { property: "og:image:height", content: String(preview.height) },
      { property: "og:image:alt", content: preview.alt },
      { name: "twitter:image", content: imageUrl },
      { name: "twitter:image:alt", content: preview.alt },
    ],
  };
}

export const homeStructuredData = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "WebSite",
      "@id": `${SITE_ORIGIN}/#website`,
      url: `${SITE_ORIGIN}/`,
      name: SITE.shortName,
      alternateName: SITE.name,
      inLanguage: "en-KE",
      publisher: { "@id": `${SITE_ORIGIN}/#organization` },
    },
    {
      "@type": "Organization",
      "@id": `${SITE_ORIGIN}/#organization`,
      name: SITE.name,
      alternateName: SITE.shortName,
      url: `${SITE_ORIGIN}/`,
      logo: `${SITE_ORIGIN}/bnak-icon-512.png`,
      email: SITE.email,
      telephone: telHref(SITE.phone).slice(4),
      address: {
        "@type": "PostalAddress",
        streetAddress: SITE.address,
        addressLocality: "Nairobi",
        addressCountry: "KE",
      },
    },
  ],
};
