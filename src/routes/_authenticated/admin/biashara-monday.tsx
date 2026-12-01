import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/_authenticated/admin/biashara-monday")({
  staticData: { sitemap: false },
  beforeLoad: () => {
    throw redirect({ to: "/admin", search: { next: "biashara-monday" }, replace: true });
  },
});
