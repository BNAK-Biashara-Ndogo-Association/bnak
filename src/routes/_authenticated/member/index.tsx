import { createFileRoute } from "@tanstack/react-router";

import { MemberAccountDashboard } from "@/components/member-account-dashboard";

export const Route = createFileRoute("/_authenticated/member/")({
  staticData: { sitemap: false },
  head: () => ({ meta: [{ title: "My BNAK account — Member portal" }, { name: "robots", content: "noindex" }] }),
  component: MemberAccount,
});

function MemberAccount() {
  return <MemberAccountDashboard />;
}
