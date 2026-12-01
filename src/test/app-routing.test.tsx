import { QueryClient } from "@tanstack/react-query";
import { createRouter, rootRouteId } from "@tanstack/react-router";
import { describe, expect, it } from "vitest";

import { routeTree } from "@/routeTree.gen";
import server from "@/server";

// Match routes without running loaders or rendering: loaders may need a server or
// network the test run lacks, and jsdom never loads the stylesheets React waits on.
describe("App routing", () => {
  it("matches a page for / instead of falling back to not found", () => {
    const router = createRouter({ routeTree, context: { queryClient: new QueryClient() } });

    const matches = router.matchRoutes("/");

    expect(matches.at(-1)?.routeId).not.toBe(rootRouteId);
  });

  it.each(["/about", "/services", "/kazi", "/join", "/resources", "/contact", "/parcel-agents", "/admin", "/buy-bnak", "/buy-bnak/BNAK-M000123", "/member", "/member/buy-bnak", "/member/kazi"])(
    "serves the %s page",
    (path) => {
      const router = createRouter({ routeTree, context: { queryClient: new QueryClient() } });

      const matches = router.matchRoutes(path as "/about");

      expect(matches.at(-1)?.routeId).not.toBe(rootRouteId);
    },
  );

  it.each(["operations", "parcel-agents", "biashara-monday"] as const)(
    "redirects the old %s address to the single administrator page",
    (section) => {
      const router = createRouter({ routeTree, context: { queryClient: new QueryClient() } });
      const legacy = router.routesByPath[`/admin/${section}`];
      expect(() => legacy.options.beforeLoad?.({} as never)).toThrow(
        expect.objectContaining({ options: expect.objectContaining({ to: "/admin", search: { next: section } }) }),
      );
    },
  );

  it("redirects an old admin URL before the browser app starts", async () => {
    const response = await server.fetch(new Request("https://biasharandogo.com/admin/operations"), null, null);

    expect(response.status).toBe(302);
    expect(response.headers.get("location")).toBe("/admin?next=operations");
    expect(response.headers.get("cache-control")).toBe("no-store");
  });
});
