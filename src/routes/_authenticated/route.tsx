import { createFileRoute, Outlet, redirect } from "@tanstack/react-router";

import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/_authenticated")({
  staticData: { sitemap: "exclude-subtree" },
  ssr: false,
  beforeLoad: async ({ location }) => {
    const { data, error } = await supabase.auth.getUser();
    if (location.pathname.startsWith("/admin/")) {
      if (!error && data.user) {
        const { data: allowed, error: roleError } = await supabase.rpc("has_role", { _user_id: data.user.id, _role: "admin" });
        if (!roleError && allowed) return;
      }
      const next = location.pathname.slice("/admin/".length);
      throw redirect({ to: "/admin", search: { next } });
    }
    if (!error && data.user) return;
    if (location.pathname === "/member/eac") {
      const params = new URLSearchParams(location.searchStr);
      const eac = params.get("package");
      const eacCountry = params.get("country");
      throw redirect({ to: "/auth", search: { ...(eac ? { eac } : {}), ...(eacCountry ? { eacCountry } : {}) } });
    }
    throw redirect({ to: "/auth" });
  },
  component: () => <Outlet />,
});
