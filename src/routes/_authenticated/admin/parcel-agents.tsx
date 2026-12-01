import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/_authenticated/admin/parcel-agents")({
  staticData: { sitemap: false },
  beforeLoad: () => {
    throw redirect({ to: "/admin", search: { next: "parcel-agents" }, replace: true });
  },
});
