import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { GoogleSignInButton } from "@/components/google-sign-in-button";
import { GOOGLE_RETURN_KEY } from "@/lib/google-auth-return";

const { signInWithOAuth, router } = vi.hoisted(() => ({
  signInWithOAuth: vi.fn(), router: { navigate: vi.fn() },
}));
vi.mock("@tanstack/react-router", () => ({ useRouter: () => router }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { auth: { signInWithOAuth } } }));

afterEach(() => {
  cleanup();
  vi.unstubAllEnvs();
  signInWithOAuth.mockReset();
  sessionStorage.removeItem(GOOGLE_RETURN_KEY);
});

it("offers Google sign-up while the Google widget is loading and preserves the selected tier", async () => {
  vi.stubEnv("VITE_GOOGLE_CLIENT_ID", "example-google-client-id");
  signInWithOAuth.mockResolvedValue({ error: null });
  const destination = "/join?tier=genz&who=self";

  render(<GoogleSignInButton destination={destination} signUp />);
  fireEvent.click(screen.getByRole("button", { name: "Sign up with Google" }));

  await waitFor(() => expect(signInWithOAuth).toHaveBeenCalledWith({
    provider: "google", options: { redirectTo: `${window.location.origin}/auth/callback` },
  }));
  expect(sessionStorage.getItem(GOOGLE_RETURN_KEY)).toBe(destination);
});
