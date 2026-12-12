import { createMemoryHistory, createRootRoute, createRoute, createRouter, RouterProvider } from "@tanstack/react-router";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, expect, it, vi } from "vitest";
import { Route as AuthRoute } from "@/routes/auth";

const { signUp, signInWithOtp, checkDuplicate, verifyOtp, updateUser, getSession, setSession } = vi.hoisted(() => ({
  signUp: vi.fn().mockResolvedValue({ data: { session: null }, error: null }),
  signInWithOtp: vi.fn().mockResolvedValue({ error: null }),
  checkDuplicate: vi.fn().mockResolvedValue({ field: null }),
  verifyOtp: vi.fn().mockResolvedValue({ data: { session: {} }, error: null }),
  updateUser: vi.fn().mockResolvedValue({ error: null }),
  getSession: vi.fn().mockResolvedValue({ data: { session: { access_token: "access", refresh_token: "refresh" } }, error: null }),
  setSession: vi.fn().mockResolvedValue({ error: null }),
}));
vi.mock("@supabase/supabase-js", () => ({
  createClient: () => ({ auth: { signUp, signInWithOtp, verifyOtp, updateUser, getSession } }),
}));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: { auth: { setSession } },
}));

vi.mock("@/components/account-context", () => ({
  useAccount: () => ({ user: null, loading: false }),
}));

vi.mock("@tanstack/react-start", async (importOriginal) => ({
  ...await importOriginal<typeof import("@tanstack/react-start")>(),
  useServerFn: () => checkDuplicate,
}));

afterEach(() => vi.unstubAllEnvs());

async function openSignup(codesEnabled = true) {
  vi.stubEnv("VITE_SIGNUP_VERIFICATION_CODES", String(codesEnabled));
  const rootRoute = createRootRoute();
  const component = AuthRoute.options.component;
  const authRoute = createRoute({
    getParentRoute: () => rootRoute,
    path: "auth",
    ...(component ? { component } : {}),
    validateSearch: AuthRoute.options.validateSearch,
    staticData: { sitemap: false },
  });
  const joinRoute = createRoute({ getParentRoute: () => rootRoute, path: "join", staticData: { sitemap: true }, component: () => <h1>Continue to membership</h1> });
  const eacRoute = createRoute({
    getParentRoute: () => rootRoute,
    path: "member/eac",
    staticData: { sitemap: false },
    validateSearch: (search: Record<string, unknown>) => ({ country: String(search["country"] ?? "") }),
    component: () => <h1>Continue to EAC membership</h1>,
  });
  const router = createRouter({
    routeTree: rootRoute.addChildren([authRoute, joinRoute, eacRoute]),
    history: createMemoryHistory({ initialEntries: ["/auth?who=self&tier=micro"] }),
  });
  await router.load();
  render(<QueryClientProvider client={new QueryClient()}><RouterProvider router={router} /></QueryClientProvider>);
  return router;
}

it("opens and focuses the sign-in form when following its link from signup", async () => {
  const router = await openSignup();
  expect(await screen.findByRole("button", { name: "Resident" })).toBeInTheDocument();

  await act(async () => {
    await router.navigate({ to: "/auth", hash: "sign-in" });
  });

  const login = await screen.findByLabelText(/email address or mobile number/i);
  expect(login.closest("#sign-in")).toHaveFocus();
  expect(screen.queryByRole("button", { name: "Resident" })).not.toBeInTheDocument();
});

it("collects Kenyan identity, contact, and password in order", async () => {
  checkDuplicate.mockClear();
  await openSignup();
  expect(await screen.findByRole("button", { name: "Foreigner" })).toBeInTheDocument();
  expect(screen.queryByLabelText(/^ID number/i)).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Resident" }));
  expect(await screen.findByText("Validate", { selector: "[aria-current=step]" })).toBeInTheDocument();
  expect(screen.queryByText("Who are you registering?")).not.toBeInTheDocument();
  expect(screen.queryByLabelText(/email address/i)).not.toBeInTheDocument();

  expect(screen.getByRole("button", { name: "Validate" })).toBeDisabled();
  fireEvent.change(screen.getByLabelText(/^ID number/i), { target: { value: "12345678" } });
  fireEvent.change(screen.getByLabelText(/^first name/i), { target: { value: "Amina" } });
  fireEvent.change(screen.getByLabelText(/^year of birth/i), { target: { value: "1990" } });
  expect(screen.getByRole("button", { name: "Validate" })).toBeDisabled();
  expect(screen.getByLabelText(/middle name \(optional\)/i)).not.toBeRequired();
  fireEvent.change(screen.getByLabelText(/^last name/i), { target: { value: "Wanjiku" } });
  expect(screen.getByRole("button", { name: "Validate" })).toBeEnabled();
  fireEvent.click(screen.getByRole("button", { name: "Validate" }));

  expect(await screen.findByText("Contact", { selector: "[aria-current=step]" })).toBeInTheDocument();
  fireEvent.change(screen.getByLabelText(/phone number/i), { target: { value: "0712345678" } });
  expect(screen.getByLabelText(/email address \(optional\)/i)).not.toBeRequired();
  fireEvent.click(screen.getByRole("button", { name: "Next" }));
  expect(await screen.findByText("Password", { selector: "[aria-current=step]" })).toBeInTheDocument();
  fireEvent.change(screen.getByLabelText(/^password \*/i), { target: { value: "password123" } });
  fireEvent.change(screen.getByLabelText(/confirm password/i), { target: { value: "password123" } });
  fireEvent.click(screen.getByRole("button", { name: "Next" }));

  expect(await screen.findByText("Complete", { selector: "[aria-current=step]" })).toBeInTheDocument();
  expect(updateUser).not.toHaveBeenCalled();
  expect(checkDuplicate).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("checkbox", { name: /agree to the BNAK terms/i }));
  fireEvent.click(screen.getByRole("button", { name: "Complete registration" }));
  fireEvent.change(await screen.findByLabelText(/6-digit verification code/i), { target: { value: "123456" } });
  fireEvent.click(screen.getByRole("button", { name: "Verify text message code" }));
  expect(await screen.findByRole("heading", { name: "Continue to membership" })).toBeInTheDocument();
  expect(signUp).toHaveBeenCalledWith(expect.objectContaining({
    phone: "+254712345678",
    options: { data: expect.objectContaining({ full_name: "Amina Wanjiku" }) },
  }));
  expect(verifyOtp).toHaveBeenCalledWith({ phone: "+254712345678", token: "123456", type: "sms" });
  expect(checkDuplicate).toHaveBeenCalledExactlyOnceWith({ data: { idNumber: "12345678", email: undefined } });
  expect(updateUser).toHaveBeenCalledWith({ password: "password123" });
  expect(setSession).toHaveBeenCalledWith({ access_token: "access", refresh_token: "refresh" });
  sessionStorage.clear();
});

it("collects foreign identity details before contact and continues to EAC membership", async () => {
  const router = await openSignup();
  fireEvent.click(await screen.findByRole("button", { name: "Foreigner" }));
  expect(router.state.location.pathname).toBe("/auth");
  expect(screen.getByRole("button", { name: "Validate" })).toBeDisabled();
  fireEvent.change(screen.getByLabelText(/country of citizenship/i), { target: { value: "Uganda" } });
  expect(screen.getByLabelText(/identity document/i)).toHaveValue("Passport");
  fireEvent.change(screen.getByLabelText(/passport number/i), { target: { value: "UG123456" } });
  fireEvent.change(screen.getByLabelText(/^first name/i), { target: { value: "Amina" } });
  fireEvent.change(screen.getByLabelText(/^middle name/i), { target: { value: "Njeri" } });
  fireEvent.change(screen.getByLabelText(/^last name/i), { target: { value: "Wanjiku" } });
  fireEvent.change(screen.getByLabelText(/^year of birth/i), { target: { value: "1990" } });
  fireEvent.click(screen.getByRole("button", { name: "Validate" }));

  fireEvent.change(await screen.findByLabelText(/phone number/i), { target: { value: "+256712345678" } });
  fireEvent.change(screen.getByLabelText(/email address/i), { target: { value: "amina-ug@example.com" } });
  fireEvent.click(screen.getByRole("button", { name: "Next" }));
  fireEvent.change(await screen.findByLabelText(/^password \*/i), { target: { value: "password123" } });
  fireEvent.change(screen.getByLabelText(/confirm password/i), { target: { value: "password123" } });
  fireEvent.click(screen.getByRole("button", { name: "Next" }));
  fireEvent.click(await screen.findByRole("checkbox", { name: /agree to the BNAK terms/i }));
  fireEvent.click(screen.getByRole("button", { name: "Complete registration" }));
  fireEvent.change(await screen.findByLabelText(/6-digit verification code/i), { target: { value: "123456" } });
  fireEvent.click(screen.getByRole("button", { name: "Verify email code" }));

  expect(await screen.findByRole("heading", { name: "Continue to EAC membership" })).toBeInTheDocument();
  expect(router.state.location.search).toEqual({ country: "Uganda" });
  expect(signUp).toHaveBeenLastCalledWith(expect.objectContaining({
    email: "amina-ug@example.com",
    options: { data: expect.objectContaining({ phone: "+256712345678", full_name: "Amina Njeri Wanjiku" }) },
  }));
  sessionStorage.clear();
});

it("recovers a phone-only account without creating another account", async () => {
  await openSignup();
  fireEvent.click(await screen.findByRole("button", { name: "Sign in" }));
  fireEvent.click(screen.getByRole("button", { name: "Forgot password?" }));
  fireEvent.change(screen.getByLabelText(/email address or mobile number/i), { target: { value: "0712345678" } });
  fireEvent.click(screen.getByRole("button", { name: "Send verification code" }));
  fireEvent.change(await screen.findByLabelText(/6-digit verification code/i), { target: { value: "123456" } });
  fireEvent.click(screen.getByRole("button", { name: "Verify code" }));
  fireEvent.change(await screen.findByLabelText(/^password \*/i), { target: { value: "replacement123" } });
  fireEvent.change(screen.getByLabelText(/confirm password/i), { target: { value: "replacement123" } });
  fireEvent.click(screen.getByRole("button", { name: "Save new password" }));

  expect(await screen.findByText("Your password has been saved. You can now sign in.")).toBeInTheDocument();
  expect(signInWithOtp).toHaveBeenCalledWith({ phone: "+254712345678", options: { shouldCreateUser: false } });
  expect(updateUser).toHaveBeenLastCalledWith({ password: "replacement123" });
});

it("keeps contact details editable when text message verification is unavailable", async () => {
  await openSignup();
  fireEvent.click(await screen.findByRole("button", { name: "Resident" }));
  fireEvent.change(screen.getByLabelText(/^ID number/i), { target: { value: "12345678" } });
  fireEvent.change(screen.getByLabelText(/^first name/i), { target: { value: "Amina" } });
  fireEvent.change(screen.getByLabelText(/^last name/i), { target: { value: "Wanjiku" } });
  fireEvent.change(screen.getByLabelText(/^year of birth/i), { target: { value: "1990" } });
  fireEvent.click(screen.getByRole("button", { name: "Validate" }));
  const phone = await screen.findByLabelText(/phone number/i);
  fireEvent.change(phone, { target: { value: "0712345678" } });
  fireEvent.click(screen.getByRole("button", { name: "Next" }));
  fireEvent.change(await screen.findByLabelText(/^password \*/i), { target: { value: "password123" } });
  fireEvent.change(screen.getByLabelText(/confirm password/i), { target: { value: "password123" } });
  fireEvent.click(screen.getByRole("button", { name: "Next" }));
  fireEvent.click(await screen.findByRole("checkbox", { name: /agree to the BNAK terms/i }));
  signUp.mockResolvedValueOnce({ data: { session: null }, error: { code: "phone_provider_disabled" } });
  fireEvent.click(screen.getByRole("button", { name: "Complete registration" }));

  expect(await screen.findByRole("alert")).toHaveTextContent("Text message verification is unavailable.");
  expect(screen.queryByLabelText(/6-digit verification code/i)).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Back" }));
  fireEvent.click(screen.getByRole("button", { name: "Back" }));
  expect(screen.getByLabelText(/phone number/i)).toHaveValue("0712345678");
  fireEvent.change(screen.getByLabelText(/email address \(optional\)/i), { target: { value: "amina@example.com" } });
  fireEvent.click(screen.getByRole("button", { name: "Next" }));
  await waitFor(() => expect(screen.getByRole("button", { name: "Next" })).toBeEnabled());
  fireEvent.click(screen.getByRole("button", { name: "Next" }));
  fireEvent.click(await screen.findByRole("button", { name: "Complete registration" }));
  expect(await screen.findByLabelText(/6-digit verification code/i)).toBeInTheDocument();
});

it("checks ID and email, requires terms, and signs in immediately when codes are off", async () => {
  signUp.mockClear();
  checkDuplicate.mockClear();
  await openSignup(false);
  fireEvent.click(await screen.findByRole("button", { name: "Resident" }));
  fireEvent.change(screen.getByLabelText(/^ID number/i), { target: { value: "12345678" } });
  fireEvent.change(screen.getByLabelText(/^first name/i), { target: { value: "Amina" } });
  fireEvent.change(screen.getByLabelText(/^last name/i), { target: { value: "Wanjiku" } });
  fireEvent.change(screen.getByLabelText(/^year of birth/i), { target: { value: "1990" } });
  fireEvent.click(screen.getByRole("button", { name: "Validate" }));
  fireEvent.change(await screen.findByLabelText(/phone number/i), { target: { value: "0712345678" } });
  const email = screen.getByLabelText(/email address/i);
  expect(email).not.toBeRequired();
  fireEvent.change(email, { target: { value: "new@example.com" } });
  fireEvent.click(screen.getByRole("button", { name: "Next" }));
  expect(await screen.findByText("Password", { selector: "[aria-current=step]" })).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Back" }));
  expect(await screen.findByLabelText(/email address/i)).toHaveValue("new@example.com");
  fireEvent.click(screen.getByRole("button", { name: "Next" }));
  fireEvent.change(await screen.findByLabelText(/^password \*/i), { target: { value: "password123" } });
  fireEvent.change(screen.getByLabelText(/confirm password/i), { target: { value: "password123" } });
  fireEvent.click(screen.getByRole("button", { name: "Next" }));

  const terms = await screen.findByRole("checkbox", { name: /agree to the BNAK terms/i });
  expect(terms).toBeRequired();
  expect(checkDuplicate).not.toHaveBeenCalled();
  expect(signUp).not.toHaveBeenCalled();
  fireEvent.click(terms);
  checkDuplicate.mockResolvedValueOnce({ field: "email" });
  fireEvent.click(screen.getByRole("button", { name: "Complete registration" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("Please sign in or reset your password.");
  expect(signUp).not.toHaveBeenCalled();
  signUp.mockResolvedValueOnce({ data: { session: { access_token: "access", refresh_token: "refresh" } }, error: null });
  fireEvent.click(screen.getByRole("button", { name: "Complete registration" }));
  expect(await screen.findByRole("heading", { name: "Continue to membership" })).toBeInTheDocument();
  expect(checkDuplicate).toHaveBeenCalledTimes(2);
  expect(checkDuplicate).toHaveBeenNthCalledWith(1, { data: { idNumber: "12345678", email: "new@example.com" } });
  expect(checkDuplicate).toHaveBeenLastCalledWith({ data: { idNumber: "12345678", email: "new@example.com" } });
  expect(signUp).toHaveBeenCalledOnce();
  expect(setSession).toHaveBeenLastCalledWith({ access_token: "access", refresh_token: "refresh" });
});

it("creates an instant mobile account when the applicant leaves email blank", async () => {
  signUp.mockClear();
  checkDuplicate.mockClear();
  await openSignup(false);
  fireEvent.click(await screen.findByRole("button", { name: "Resident" }));
  fireEvent.change(screen.getByLabelText(/^ID number/i), { target: { value: "12345678" } });
  fireEvent.change(screen.getByLabelText(/^first name/i), { target: { value: "Amina" } });
  fireEvent.change(screen.getByLabelText(/^last name/i), { target: { value: "Wanjiku" } });
  fireEvent.change(screen.getByLabelText(/^year of birth/i), { target: { value: "1990" } });
  fireEvent.click(screen.getByRole("button", { name: "Validate" }));
  fireEvent.change(await screen.findByLabelText(/phone number/i), { target: { value: "0712345678" } });
  expect(screen.getByLabelText(/email address \(optional\)/i)).not.toBeRequired();
  fireEvent.click(screen.getByRole("button", { name: "Next" }));
  fireEvent.change(await screen.findByLabelText(/^password \*/i), { target: { value: "password123" } });
  fireEvent.change(screen.getByLabelText(/confirm password/i), { target: { value: "password123" } });
  fireEvent.click(screen.getByRole("button", { name: "Next" }));
  fireEvent.click(await screen.findByRole("checkbox", { name: /agree to the BNAK terms/i }));
  signUp.mockResolvedValueOnce({ data: { session: { access_token: "mobile-access", refresh_token: "mobile-refresh" } }, error: null });
  fireEvent.click(screen.getByRole("button", { name: "Complete registration" }));

  expect(await screen.findByRole("heading", { name: "Continue to membership" })).toBeInTheDocument();
  expect(checkDuplicate).toHaveBeenCalledExactlyOnceWith({ data: { idNumber: "12345678", email: undefined } });
  expect(signUp).toHaveBeenCalledExactlyOnceWith({
    phone: "+254712345678", password: "password123",
    options: { data: { full_name: "Amina Wanjiku", phone: "0712345678", bnak_signup_id_number: "12345678" } },
  });
  expect(setSession).toHaveBeenLastCalledWith({ access_token: "mobile-access", refresh_token: "mobile-refresh" });
});
