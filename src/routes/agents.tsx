import { createFileRoute } from "@tanstack/react-router";
import { AgentRegistration } from "@/components/agent-registration";

export const Route = createFileRoute("/agents")({
  staticData: { sitemap: true },
  head: () => ({ meta: [
    { title: "Become a Parcel & Cash Agent in Kenya | BNAK" },
    { name: "description", content: "Register as a BNAK agent for parcel pickup, delivery, cash-in or cash-out services. One simple mobile application for Kenyan businesses." },
    { property: "og:title", content: "Become a Parcel & Cash Agent in Kenya | BNAK" },
    { property: "og:description", content: "Register as a BNAK agent for parcel pickup, delivery, cash-in or cash-out services. One simple mobile application for Kenyan businesses." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  component: AgentRegistration,
});
