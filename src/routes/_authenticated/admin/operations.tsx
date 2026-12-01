import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/_authenticated/admin/operations")({
  staticData: { sitemap: false },
  beforeLoad: () => {
    throw redirect({ to: "/admin", search: { next: "operations" }, replace: true });
  },
});
