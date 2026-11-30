import { createFileRoute } from "@tanstack/react-router";
import { AgentRegistration } from "@/components/agent-registration";

export const Route = createFileRoute("/parcel-agents")({
  staticData: { sitemap: true },
  head: () => ({ meta: [
    { title: "Parcel & Cash Agent Registration Kenya | BNAK" },
    { name: "description", content: "Apply to become a BNAK parcel pickup, delivery or cash agent in your county. Cash services activate after provider authorization." },
    { property: "og:title", content: "Parcel & Cash Agent Registration Kenya | BNAK" },
    { property: "og:description", content: "Apply to become a BNAK parcel pickup, delivery or cash agent in your county. Cash services activate after provider authorization." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  component: AgentRegistration,
});
