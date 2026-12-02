import { createMemoryHistory, createRootRoute, createRoute, createRouter, RouterProvider } from "@tanstack/react-router";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";

import { Route as JoinRoute } from "@/routes/join";

vi.mock("@/components/account-context", () => ({
  useAccount: () => ({ user: { id: "helper", email: "helper@example.com" }, loading: false }),
}));

vi.mock("@tanstack/react-start", async (importOriginal) => ({
  ...await importOriginal<typeof import("@tanstack/react-start")>(),
  useServerFn: () => async () => undefined,
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: () => ({
      select: () => ({
        eq: () => ({
          limit: () => ({ maybeSingle: async () => ({ data: { id: "existing-application" }, error: null }) }),
        }),
      }),
    }),
  },
}));

it("opens the assisted form from the existing membership screen", async () => {
  const rootRoute = createRootRoute();
  const joinRoute = createRoute({
    getParentRoute: () => rootRoute,
    path: "join",
    component: JoinRoute.options.component,
    validateSearch: JoinRoute.options.validateSearch,
  });
  const memberRoute = createRoute({ getParentRoute: () => rootRoute, path: "member" });
  const router = createRouter({
    routeTree: rootRoute.addChildren([joinRoute, memberRoute]),
    history: createMemoryHistory({ initialEntries: ["/join"] }),
  });
  await router.load();
  render(<RouterProvider router={router} />);

  const link = await screen.findByRole("link", { name: "Register someone else" });
  await act(async () => { fireEvent.click(link); });

  expect(await screen.findByRole("heading", { name: "Applicant registration" })).toBeInTheDocument();
  expect(router.state.location.search).toEqual({ who: "other" });
});
