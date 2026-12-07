// Browser-safe site content. No server imports here: route modules are evaluated during SSR.

import farmersHarvest from "@/assets/kenyan-farmers-harvest.jpg";
import juaKali from "@/assets/jua-kali-artisan.jpg";
import tailorShop from "@/assets/kenyan-tailor-shop.jpg";

export const SITE = {
  name: "Biashara Ndogo Association of Kenya",
  shortName: "BNAK",
  tagline: "Kukuza biashara pamoja",
  email: "partnerships@biasharandogo.com",
  phone: "0711 422 163",
  whatsapp: "0711 422 163",
  address: "Kaptembwa House, 3rd Floor, Kenyatta Avenue",
  city: "Nairobi, Kenya",
  hours: "Mon–Fri, 8:30am – 5:00pm (EAT)",
  founded: 2016,
  infoEmail: "info@biashandogo.com",
};

/** tel: link that opens the calling screen, normalised to +254 international form. */
export function telHref(phone: string) {
  const digits = phone.replace(/\D/g, "");
  const national = digits.startsWith("0")
    ? `254${digits.slice(1)}`
    : digits.startsWith("254")
      ? digits
      : `254${digits}`;
  return `tel:+${national}`;
}

export const STATS = [
  { value: "100,000+", label: "Members across Kenya" },
  { value: "47", label: "Counties reached" },
  { value: "KSh 300M", label: "Finance facilitated" },
  { value: "10,000+", label: "Grassroots Coordinators" },
];

export type Service = {
  slug: string;
  title: string;
  summary: string;
  image: string;
  includes: string[];
  who: string;
  cost: string;
};

export const SERVICES: Service[] = [
  {
    slug: "business-training",
    title: "Business Training",
    summary:
      "Practical workshops in bookkeeping, pricing, customer service and digital marketing — delivered in person in your county and on WhatsApp between sessions.",
    image: "/training.jpg",
    includes: [
      "Two-day bootcamp: record keeping, cash flow and pricing",
      "Monthly clinics on tax, invoicing and stock control",
      "Phone photography and social selling for retail traders",
      "Peer circle that meets every month after the course",
    ],
    who: "Any member trading for at least three months.",
    cost: "Free for members · KSh 1,500 for non-members",
  },
  {
    slug: "access-to-finance",
    title: "Access to Finance",
    summary:
      "We prepare you for a loan, then introduce you to lenders who actually serve small businesses — SACCOs, banks, mobile products and the Hustler Fund.",
    image: "/finance.jpg",
    includes: [
      "Free readiness check on your records and collateral",
      "Group savings and credit circles in 18 counties",
      "Introductions to partner SACCOs and bank MSME desks",
      "Help preparing a one-page business case for the lender",
    ],
    who: "Members with six months of records, or a group of five.",
    cost: "Free to prepare · lender interest rates apply",
  },
  {
    slug: "market-linkages",
    title: "Market Linkages",
    summary:
      "Trade fairs, buyer matchmaking and an online member directory so you can find customers, suppliers and bulk deals beyond your own street.",
    image: "/trade-fair.jpg",
    includes: [
      "Quarterly county trade fairs with pre-screened buyers",
      "Member directory with 12,400+ verified businesses",
      "Bulk input buying groups for maize, oil, packaging and fuel",
      "Introductions to exporters and institutional buyers",
    ],
    who: "All members. Trade fair stands are first come, first served.",
    cost: "Free listing · KSh 2,000 per trade fair stand",
  },
  {
    slug: "compliance-support",
    title: "Compliance Support",
    summary:
      "Clear, plain-language help with the paperwork that keeps you open: KRA PIN and returns, county permits, KEBS marking and business registration.",
    image: "/hero-market.jpg",
    includes: [
      "Step-by-step KRA PIN, iTax and simplified tax clinics",
      "Single business permit guidance from your county office",
      "KEBS and food handling standards checklists",
      "Name search and sole-proprietorship registration help",
    ],
    who: "Any member, including informal traders without a licence yet.",
    cost: "Free advice · government fees payable at the office",
  },
];

/** Company partnership packages. */
export const PARTNERSHIP_FEES = [
  {
    id: "county",
    name: "County Market Partner",
    amount: 15000,
    price: "KSh 15,000",
    perks: [
      "Be part of the county MSME network.",
      "Access local markets.",
      "Promote your brand.",
      "Build business connections.",
    ],
  },
  {
    id: "national",
    name: "National Market Partner",
    amount: 20000,
    price: "KSh 20,000",
    perks: [
      "Be part of the national MSME network.",
      "Access all 47 county markets.",
      "Promote your brand nationwide.",
      "Build strategic partnerships.",
    ],
  },
] as const;

export const FEE_LABEL = "One-time Program Onboarding & Platform Support Fee";

export const MEMBERSHIP_TIERS = [
  { id: "genz" as const, name: "BNAK GEN Z", amount: 250, price: "KSh 250 / Year", note: "Age 18–22", perks: ["Membership", "Business & Digital Skills", "Mentorship & Opportunities", "BNAK Events & Network"] },
  { id: "micro" as const, name: "Micro Business", amount: 350, price: "KSh 350", note: "Mama mboga, kiosks, boda boda operators, small traders, artisans and home-based businesses", perks: ["Member profile", "Opportunity alerts", "BNAK updates", "Member community"] },
  { id: "farmers" as const, name: "Farmers", amount: 500, price: "KSh 500", note: "Dedicated category for farmers and agribusinesses", perks: ["All Micro benefits", "Agribusiness opportunity alerts", "Farmer training & networking", "Market linkage updates"] },
  { id: "sme" as const, name: "SME", amount: 700, price: "KSh 700", note: "Single-location businesses such as shops, salons, restaurants, chemists and boutiques", perks: ["All Micro benefits", "Business visibility", "Training & networking", "Targeted opportunity alerts"] },
  { id: "startup" as const, name: "Startup Plus", amount: 10000, price: "KSh 10,000/year", note: "New and emerging businesses, early-stage traders, producers, online businesses and service providers", perks: ["Product Pilot", "Launch Support", "Market Testing", "Promotion", "Growth Support"] },
  { id: "growth" as const, name: "Growth SME", amount: 1000, price: "KSh 1,000", note: "Growing businesses such as mini-markets, small wholesalers, small manufacturers, distributors, bakeries, hardware and agrovets", perks: ["All SME benefits", "Enhanced profile visibility", "Priority opportunity notifications", "Business facilitation / program consideration"] },
  { id: "enterprise" as const, name: "Enterprise SME", amount: 5000, price: "KSh 5,000", note: "Larger SMEs, multi-branch businesses and established enterprises within the SME sector", perks: ["All Growth benefits", "Enhanced business profile", "Networking & business engagement", "Corporate program participation consideration"] },
];

export const COORDINATOR_TIER = { id: "coordinator" as const, name: "Coordinators", amount: 500, price: "KSh 500", note: "Grassroots association representatives and business activation agents", perks: ["Member number", "BNAK Coordinator badge", "Leadership training", "Community mobilisation support"] };

/** Enterprise is retained for existing members; all other business categories accept new members. */
/** Shown in ascending price order so packages are easy to compare. */
export const JOIN_MEMBERSHIP_TIERS = [...MEMBERSHIP_TIERS.filter((tier) => tier.id !== "enterprise"), COORDINATOR_TIER].sort((a, b) => a.amount - b.amount);

export const ALL_MEMBERSHIP_TIERS = [...MEMBERSHIP_TIERS, COORDINATOR_TIER];

/** The interface displays the shared fee; registration submits only the validated category ID. */
export function getMembershipTier(id: string) {
  return ALL_MEMBERSHIP_TIERS.find((tier) => tier.id === id);
}

export const BUSINESS_CATEGORIES = [
  { name: "Retail", eg: "kinyozi, shop, boutique, grocery, hardware" },
  { name: "Agriculture", eg: "farming, poultry, dairy" },
  { name: "Food", eg: "mama mboga, food kiosk, restaurant" },
  { name: "Transport", eg: "boda boda, taxi, matatu" },
  { name: "Jua Kali", eg: "tailor, welder, carpenter" },
  { name: "Services", eg: "cyber, cleaning, repair" },
  { name: "Construction", eg: "mason, plumber, electrician" },
  { name: "Other", eg: "anything else" },
] as const;

export const PREMISES = ["Shop", "Stall", "Kiosk", "Market stand", "Street vending", "Home", "Workshop", "Office", "Farm", "Online", "Mobile", "Other"] as const;

export const INTERESTS = ["Opportunities", "Training", "Funding", "Markets", "Networking", "Youth", "Women", "Agriculture", "Digital skills", "Advocacy", "Government opportunities", "Exhibitions", "Other"] as const;

export const GENDERS = ["Female", "Male", "Prefer not to say"] as const;
export const AGE_GROUPS = ["18–24", "25–35", "36–45", "46–60", "60+"] as const;

export const SLIDES = [
  { image: "/hero-market.jpg", kicker: "The apex association for small businesses in Kenya", title: "From Grassroots to National Voice.", body: "Biashara Ndogo Association of Kenya (BNAK) unites, represents and champions small businesses across Kenya, connecting grassroots enterprises to a stronger national voice.", cta: { to: "/join", label: "JOIN BNAK" } },
  { image: farmersHarvest, position: "90% center", alt: "Two Kenyan farmers harvesting fresh leafy crops", kicker: "Farmers & Agribusiness", title: "From harvest to thriving agribusiness.", body: "Practical support for Kenyan farmers to improve production, add value and reach reliable buyers.", cta: { to: "/services", label: "Explore agribusiness support" } },
  { image: juaKali, position: "85% center", alt: "Kenyan Jua Kali artisan welding metal boxes in an open-air workshop", kicker: "Jua Kali & Manufacturing", title: "Made in Kenya, built to grow.", body: "Training, tools finance and new markets for artisans, welders and small manufacturers.", cta: { to: "/join", label: "Join as an artisan" } },
  { image: tailorShop, position: "75% center", alt: "Kenyan woman tailor sewing kitenge fabric in her shop", kicker: "Fashion & Tailoring", title: "Stitching small shops into strong brands.", body: "Skills, credit and customers for tailors, designers and textile traders.", cta: { to: "/services", label: "See business support" } },
  { image: "/finance.jpg", kicker: "Mikopo", title: "Apply for a business loan online", body: "Tell us what you need. We match you with partner SACCOs and banks in days.", cta: { to: "/loans", label: "Apply for a loan" } },
  { image: "/training.jpg", kicker: "Wakala", title: "Become a cash in / cash out agent", body: "Earn commission on every deposit and withdrawal from your own shop.", cta: { to: "/agents", label: "Become an agent" } },
  { image: "/trade-fair.jpg", kicker: "Ushirikiano", title: "Partner with Kenya's MSMEs", body: "Corporate, finance, telecom, agriculture and county partnerships open now.", cta: { to: "/partners", label: "See partnerships" } },
] as const;

export const NEWS = [
  { date: "10 Nov 2026", tag: "Finance", title: "Online loan applications open to all members", body: "Members can now apply for business loans online and get matched with partner lenders within days." },
  { date: "2 Nov 2026", tag: "Agents", title: "BNAK agent network launches in 12 counties", body: "Members with a shop can now offer cash in and cash out services and earn commission." },
  { date: "25 Oct 2026", tag: "Partnerships", title: "New partnership for ward coordinators", body: "Coordinators in 1,450 wards will receive leadership training and recruitment support." },
];

export const STEPS = [
  {
    n: "01",
    title: "Tell us about your business",
    body: "Fill the join form — name, business, county and what you do. It takes under two minutes.",
  },
  {
    n: "02",
    title: "We verify and call you",
    body: "A county officer confirms your details and calls you within two working days.",
  },
  {
    n: "03",
    title: "Start using your membership",
    body: "Get your member number, join a savings circle or training class, and appear in the directory.",
  },
];

export const STORIES = [
  {
    quote:
      "I used to keep everything in my head. After the bookkeeping class I knew which vegetables were actually paying me, and I cut two losses a week.",
    name: "Grace Wanjiku",
    detail: "Vegetable trader · Kiritat market, Nyeri",
    programme: "Business Training",
  },
  {
    quote:
      "The association sat with me and my records, then walked me into the SACCO. I got KSh 180,000 in nine days and bought a second boda.",
    name: "Peter Otieno",
    detail: "Boda boda owner · Kisumu",
    programme: "Access to Finance",
  },
  {
    quote:
      "At the Nakuru trade fair I met a buyer from Mombasa. We have shipped to him every month since March.",
    name: "Amina Hassan",
    detail: "Honey and coffee packer · Nakuru",
    programme: "Market Linkages",
  },
];

export const EVENTS = [
  {
    date: "2026-12-03",
    label: "Thu 3 Dec",
    title: "Bookkeeping that pays for itself",
    county: "Nairobi",
    venue: "BNAK training room, Kenyatta Avenue",
    seats: 40,
    time: "9:00am – 4:00pm",
  },
  {
    date: "2026-12-10",
    label: "Thu 10 Dec",
    title: "Getting a loan: what lenders really check",
    county: "Kisumu",
    venue: "County MSME office, Oginga Odinga Street",
    seats: 60,
    time: "9:00am – 1:00pm",
  },
  {
    date: "2027-01-15",
    label: "Fri 15 Jan",
    title: "KRA simplified tax clinic",
    county: "Nakuru",
    venue: "BNAK county desk, Nakuru CBD",
    seats: 50,
    time: "10:00am – 3:00pm",
  },
  {
    date: "2027-01-28",
    label: "Thu 28 Jan",
    title: "Trade fair buyer matchmaking",
    county: "Mombasa",
    venue: "Bombs Road trade fair grounds",
    seats: 120,
    time: "8:30am – 5:00pm",
  },
];

export const EXTRA_EVENTS = [
  { date: "2027-02-12", label: "Fri 12 Feb", title: "Women in business forum", county: "Kiambu", venue: "Thika Town Hall", seats: 150, time: "9:00am – 3:00pm" },
  { date: "2027-02-26", label: "Fri 26 Feb", title: "Agent onboarding: cash in & cash out", county: "Eldoret", venue: "BNAK county desk, Uganda Road", seats: 80, time: "10:00am – 2:00pm" },
  { date: "2027-03-11", label: "Thu 11 Mar", title: "Youth enterprise & digital selling bootcamp", county: "Machakos", venue: "Machakos Youth Centre", seats: 100, time: "9:00am – 4:00pm" },
  { date: "2027-03-25", label: "Thu 25 Mar", title: "Coordinators' leadership summit", county: "Nairobi", venue: "KICC, Nairobi", seats: 300, time: "8:30am – 5:00pm" },
  { date: "2027-04-22", label: "Thu 22 Apr", title: "BNAK MSME Expo & awards", county: "Nairobi", venue: "Sarit Expo Centre", seats: 1000, time: "9:00am – 6:00pm" },
  { date: "2027-05-13", label: "Ongoing", title: "Import & export: trading across borders", county: "", venue: "", seats: 100, time: "9:00am – 4:00pm" },
];

EVENTS.push(...EXTRA_EVENTS);

export const GUIDES = [
  {
    title: "Keeping books with a notebook",
    minutes: 6,
    body: "The four columns every small trader needs — sales, purchases, cash in, cash out — and how to close them off on a Sunday without a computer.",
  },
  {
    title: "Before you borrow: a one-page business case",
    minutes: 8,
    body: "What a SACCO credit officer looks for, how much you can honestly repay, and the three sentences that make an application move faster.",
  },
  {
    title: "Your first single business permit",
    minutes: 5,
    body: "Which county office to visit, the documents to carry, the fee to expect and how to avoid the brokers charging double.",
  },
  {
    title: "Selling on WhatsApp and TikTok",
    minutes: 7,
    body: "Photo setup on a KSh 500 budget, a posting rhythm that does not eat your day, and how to answer price enquiries without losing the sale.",
  },
  {
    title: "Pricing so you actually make money",
    minutes: 6,
    body: "Working out your real cost per unit, adding the margin that covers rent and transport, and when a discount is worth it.",
  },
];

export const FAQS = [
  { q: "What is BNAK?", a: "Biashara Ndogo Association of Kenya (BNAK) unites, represents and supports small businesses, traders and farmers across Kenya." },
  { q: "How do I register?", a: "Tap Join BNAK, choose your package, sign in with Google or email, fill in your KYC in 3 short steps and pay with M-Pesa. It takes about 3 minutes and needs no document uploads." },
  { q: "Can I register someone else?", a: "Yes. Choose Someone else on the Join page. Sign in to your own account, then enter the applicant's details and pay. Their account is created after successful payment." },
  { q: "Which packages are available?", a: `Micro Business KSh 350, Farmers KSh 500, Coordinators KSh 500, SME KSh 700, Growth SME KSh 1,000 and Startup Plus KSh 10,000/year. Companies can join as ${PARTNERSHIP_FEES.map(({ name, price }) => `${name} (${price})`).join(" or ")}.` },
  { q: "Who is the Coordinators Package for?", a: "Grassroots association representatives and business activation agents. You share your area and role, pay KSh 500 and receive Coordinator status with your membership." },
  { q: "How do I pay?", a: "By M-Pesa. You get a prompt on your phone; you can use your registered number or enter another one. If payment fails, tap Retry Payment or Change Number — your details stay saved." },
  { q: "How long does membership last?", a: "12 months from successful payment. You can renew from My Account; expired memberships lock certificates and member benefits until renewed." },
  { q: "What do I get after paying?", a: "A permanent member number, active status, membership certificate, BUY BNAK poster, QR profile and access to member benefits and opportunities." },
  { q: "How do partnerships work?", a: "Choose County or National Market Partner, complete the company KYC and Area of Partnership, pay online and download your Partner Poster. Partnerships are non-exclusive." },
  { q: "Can I change my package?", a: "Yes. Before paying, tap Change Package — your details are kept. After paying, you can upgrade to a higher package from My Account and only pay the difference." },
  { q: "How do I update my details?", a: "Sign in and open My Account. You can update business, contact and location details. Your verified name and ID number stay locked for security." },
  { q: "How do I contact BNAK?", a: "Tap WhatsApp Us and choose the service you need, call 0711 422 163, or email partnerships@biasharandogo.com." },
];

export const VALUES = [
  { title: "Member first", body: "Programmes are designed with traders, not for them. Our board keeps four seats for ordinary members." },
  { title: "Plain language", body: "No jargon in class, in a loan application or on this site. If we cannot explain it simply, we redo it." },
  { title: "County by county", body: "Officers live where the members trade. Decisions that affect a county are made with that county." },
  { title: "Open books", body: "We publish our accounts and where every shilling of membership fees went, every year." },
];

export const TEAM = [
  { name: "Esther Njoroge", role: "Executive Director", note: "Ran county MSME programmes for eleven years." },
  { name: "Daniel Mwangi", role: "Head of Training", note: "Built the bookkeeping curriculum now used in 47 counties." },
  { name: "Fatuma Ali", role: "Head of Finance Linkages", note: "Former SACCO credit officer." },
  { name: "Joseph Kiplagat", role: "Head of County Networks", note: "Coordinates 340 volunteer ward representatives." },
];

export const TIMELINE = [
  { year: "2016", body: "Nine traders in Kiritat market start a savings circle and a shared notebook of buyers." },
  { year: "2018", body: "Registered as an association; first training run in Nyeri and Murang'a." },
  { year: "2021", body: "Savings and credit circles reach 18 counties; first KSh 100M facilitated." },
  { year: "2023", body: "Member directory opens; businesses listed and verified." },
  { year: "2026", body: "Active in all 47 counties with ward representatives across Kenya." },
];

export const COUNTIES = [
  "Baringo", "Bomet", "Bungoma", "Busia", "Elgeyo-Marakwet", "Embu", "Garissa", "Homa Bay",
  "Isiolo", "Kajiado", "Kakamega", "Kericho", "Kiambu", "Kilifi", "Kirinyaga", "Kisii",
  "Kisumu", "Kitui", "Kwale", "Laikipia", "Lamu", "Machakos", "Makueni", "Mandera",
  "Marsabit", "Meru", "Migori", "Mombasa", "Murang'a", "Nairobi", "Nakuru", "Nandi",
  "Narok", "Nyamira", "Nyandarua", "Nyeri", "Samburu", "Siaya", "Taita-Taveta", "Tana River",
  "Tharaka-Nithi", "Trans Nzoia", "Turkana", "Uasin Gishu", "Vihiga", "Wajir", "West Pokot",
];

export const BUSINESS_TYPES = [
  "Retail & trade",
  "Agriculture & agribusiness",
  "Food & beverage",
  "Manufacturing & crafts",
  "Transport & logistics",
  "Hair, beauty & tailoring",
  "Construction & building",
  "Digital & tech services",
  "SACCO or savings group",
  "Tourism & hospitality",
  "Other",
];

export const PROGRAMS = [
  { icon: "youth", title: "Youth Empowerment", body: "Entrepreneurship training, mentorship, innovation and startup support for young entrepreneurs." },
  { icon: "women", title: "Women in Business", body: "Business growth, networking, financial inclusion, leadership and market access for women." },
  { icon: "farm", title: "Farmers & Agribusiness", body: "Support for small-scale farmers, value addition and access to buyers." },
  { icon: "pwd", title: "Persons with Disabilities", body: "Inclusive entrepreneurship, accessible opportunities and economic empowerment." },
  { icon: "sme", title: "SME Empowerment & Opportunities", body: "Training, finance, procurement and market opportunities for every member business." },
] as const;

export const GALLERY = [
  { src: "/trade-fair.jpg", category: "Exhibitions", caption: "SME trade fair, Nakuru", date: "Oct 2026" },
  { src: "/training.jpg", category: "Training", caption: "Bookkeeping workshop, Nyeri", date: "Sep 2026" },
  { src: "/finance.jpg", category: "Women in Business", caption: "Women's savings circle, Kisumu", date: "Aug 2026" },
  { src: "/hero-market.jpg", category: "Community", caption: "Grassroots traders outreach, Nairobi", date: "Jul 2026" },
  { src: "/training.jpg", category: "Youth", caption: "Youth enterprise bootcamp, Machakos", date: "Jun 2026" },
  { src: "/trade-fair.jpg", category: "Agribusiness", caption: "Farmers' produce market day, Eldoret", date: "May 2026" },
] as const;
