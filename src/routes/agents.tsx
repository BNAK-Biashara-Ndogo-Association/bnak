import { pageSeo } from "@/lib/seo";
import { createFileRoute } from "@tanstack/react-router";
import { AgentRegistration } from "@/components/agent-registration";

export const Route = createFileRoute("/agents")({
  staticData: { sitemap: true },
  head: () => pageSeo({
    path: "/agents",
    title: "Parcel & Cash Agent Registration in Kenya | BNAK",
    description: "Apply to become a BNAK parcel pickup, delivery or cash agent in your county. Cash services require authorization from the provider.",
    image: "training",
  }),
  component: AgentRegistration,
});
