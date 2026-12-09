import { createMemoryHistory, createRootRoute, createRoute, createRouter, RouterProvider } from "@tanstack/react-router";
import { render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";

import { Route as JoinRoute } from "@/routes/join";

const { useAccount } = vi.hoisted(() => ({ useAccount: vi.fn() }));
vi.mock("@/components/account-context", () => ({ useAccount }));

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

async function openJoin(path: string) {
  const rootRoute = createRootRoute();
  const component = JoinRoute.options.component;
  const joinRoute = createRoute({
    getParentRoute: () => rootRoute,
    path: "join",
    ...(component ? { component } : {}),
    validateSearch: JoinRoute.options.validateSearch,
    staticData: { sitemap: true },
  });
  const memberRoute = createRoute({ getParentRoute: () => rootRoute, path: "member", staticData: { sitemap: false } });
  const router = createRouter({
    routeTree: rootRoute.addChildren([joinRoute, memberRoute]),
    history: createMemoryHistory({ initialEntries: [path] }),
  });
  await router.load();
  render(<RouterProvider router={router} />);
  return router;
}

it("keeps the existing membership screen focused on the signed-in member", async () => {
  useAccount.mockReturnValue({ user: { id: "helper", email: "helper@example.com" }, loading: false });
  await openJoin("/join");
  expect(await screen.findByRole("heading", { name: "You already have a membership application" })).toBeInTheDocument();
  expect(screen.queryByRole("link", { name: "Register someone else" })).not.toBeInTheDocument();
});

it("opens applicant registration directly for a guest", async () => {
  useAccount.mockReturnValue({ user: null, loading: false });
  await openJoin("/join?who=other");

  expect(await screen.findByRole("heading", { name: "Applicant registration" })).toBeInTheDocument();
  expect(screen.getByText("Registering as a guest")).toBeInTheDocument();
  expect(screen.getByLabelText("Applicant email (optional)")).not.toBeRequired();
});

it("opens the EAC registration options for a foreigner", async () => {
  useAccount.mockReturnValue({ user: null, loading: false });
  await openJoin("/join?audience=foreigner");

  expect(await screen.findByRole("button", { name: "Other EAC Country" })).toHaveAttribute("aria-pressed", "true");
  expect(screen.getByRole("combobox", { name: "Click to select your country" })).toBeInTheDocument();
});
