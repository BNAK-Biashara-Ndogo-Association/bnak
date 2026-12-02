import { lazy, Suspense, useEffect, useState, type FormEvent } from "react";
import { QueryErrorResetBoundary, useQueryClient } from "@tanstack/react-query";
import { CatchBoundary, createFileRoute, useNavigate } from "@tanstack/react-router";
import bnakLogo from "@/assets/bnak-logo.png";
import { useAccount } from "@/components/account-context";
import { AdminHeader, type AdminSection } from "@/components/admin-header";
import { PasswordInput } from "@/components/password-input";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/admin")({
  staticData: { sitemap: false },
  validateSearch: (search: Record<string, unknown>): { next?: string } =>
    typeof search["next"] === "string" ? { next: search["next"] } : {},
  head: () => ({
    meta: [{ title: "Administrator sign-in — BNAK" }, { name: "robots", content: "noindex" }],
  }),
  component: AdminSignIn,
});

const inputClass =
  "min-h-11 w-full rounded-xl border bg-background px-4 py-2 text-base focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary";

const panels = {
  overview: lazy(() =>
    import("@/components/admin/operations").then(({ OperationsOverview }) => ({
      default: OperationsOverview,
    })),
  ),
  operations: lazy(() =>
    import("@/components/admin/operations").then(({ OperationsAdmin }) => ({
      default: OperationsAdmin,
    })),
  ),
  "parcel-agents": lazy(() =>
    import("@/components/admin/parcel-agents").then(({ ParcelAgentAdmin }) => ({
      default: ParcelAgentAdmin,
    })),
  ),
  "biashara-monday": lazy(() =>
    import("@/components/admin/biashara-monday").then(({ MondayAdmin }) => ({
      default: MondayAdmin,
    })),
  ),
};

function AdminSignIn() {
  const { user, loading } = useAccount();
  const { next } = Route.useSearch();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [recovering, setRecovering] = useState(false);
  const [notice, setNotice] = useState("");
  const [access, setAccess] = useState<{
    userId: string;
    allowed: boolean;
    message?: string;
  } | null>(null);
  const [accessCheck, setAccessCheck] = useState(0);
  const [section, setSection] = useState<AdminSection>("overview");
  const userId = user?.id;
  const currentAccess = access?.userId === userId ? access : null;
  const isAdmin = currentAccess?.allowed === true;

  useEffect(() => {
    if (!next) return;
    setSection(next === "parcel-agents" || next === "biashara-monday" ? next : "operations");
    void navigate({ to: "/admin", search: {}, replace: true });
  }, [next, navigate]);

  useEffect(() => {
    if (!userId) {
      setAccess(null);
      return;
    }
    let current = true;
    async function checkAccess(userId: string) {
      try {
        const { data, error: identityError } = await supabase.auth.getUser();
        if (identityError || !data.user || data.user.id !== userId) throw new Error();
        const { data: allowed, error: roleError } = await supabase.rpc("has_role", {
          _user_id: data.user.id,
          _role: "admin",
        });
        if (roleError) throw new Error();
        if (!current) return;
        setAccess({ userId, allowed: allowed === true });
      } catch {
        if (current)
          setAccess({
            userId,
            allowed: false,
            message: "Administrator access could not be verified. Please try signing in again.",
          });
      }
    }
    void checkAccess(userId);
    return () => {
      current = false;
    };
  }, [userId, accessCheck]);

  function changeMode(recover: boolean) {
    setRecovering(recover);
    setError("");
    setNotice("");
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const email = String(form.get("email") ?? "").trim();
    setError("");
    setNotice("");
    setBusy(true);
    try {
      if (recovering) {
        const { error: resetError } = await supabase.auth.resetPasswordForEmail(email, {
          redirectTo: new URL("/reset-password", window.location.origin).href,
        });
        if (resetError) throw resetError;
        setNotice("If an account exists for that email, you’ll receive a password reset link.");
        return;
      }
      if (userId) {
        await queryClient.cancelQueries();
        queryClient.clear();
      }
      const { error: signInError } = await supabase.auth.signInWithPassword({
        email,
        password: String(form.get("password") ?? ""),
      });
      if (signInError) {
        setError(signInError.message);
      } else {
        setAccess(null);
        setAccessCheck((check) => check + 1);
      }
    } catch {
      setError(
        recovering
          ? "The reset link could not be requested. Please try again."
          : "Sign-in is unavailable. Please try again.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function signOut() {
    setBusy(true);
    try {
      await queryClient.cancelQueries();
      queryClient.clear();
      const { error: signOutError } = await supabase.auth.signOut();
      if (signOutError) throw signOutError;
      setError("");
    } catch {
      setError("Sign-out failed. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  if (isAdmin) {
    const Panel = panels[section];
    return (
      <>
        <AdminHeader section={section} onSectionChange={setSection} />
        <QueryErrorResetBoundary key={section}>
          {({ reset: resetQuery }) => (
            <CatchBoundary
              getResetKey={() => section}
              errorComponent={({ reset }) => (
                <section className="mx-auto grid max-w-xl justify-items-center gap-4 px-5 py-16 text-center">
                  <p role="alert">This administration section couldn’t load.</p>
                  <Button
                    onClick={() => {
                      resetQuery();
                      reset();
                    }}
                  >
                    Try again
                  </Button>
                </section>
              )}
            >
              <Suspense
                fallback={
                  <p role="status" className="px-5 py-16 text-center">
                    Loading administration records…
                  </p>
                }
              >
                <Panel />
              </Suspense>
            </CatchBoundary>
          )}
        </QueryErrorResetBoundary>
      </>
    );
  }

  return (
    <section className="mx-auto grid max-w-md gap-5 px-5 py-16">
      <img
        src={bnakLogo}
        alt="BNAK"
        className="h-16 w-auto max-w-full justify-self-start object-contain"
      />
      <h1 className="font-display text-3xl font-extrabold text-primary">
        {recovering ? "Reset your password" : "Administrator sign-in"}
      </h1>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      {notice && (
        <p role="status" className="text-sm text-muted-foreground">
          {notice}
        </p>
      )}
      {userId && currentAccess && !recovering && (
        <p className="text-sm text-muted-foreground">
          {currentAccess.message ??
            "You’re signed in with a member account. Enter your administrator credentials to switch accounts in this browser."}
        </p>
      )}
      {loading || (userId && !currentAccess) ? (
        <p role="status">Checking administrator access…</p>
      ) : (
        <form className="grid gap-4" onSubmit={submit}>
          <label className="grid gap-1.5 font-semibold">
            Email
            <input
              className={inputClass}
              name="email"
              type="email"
              autoComplete="username"
              required
            />
          </label>
          {!recovering && (
            <label className="grid gap-1.5 font-semibold">
              Password
              <PasswordInput
                className={inputClass}
                name="password"
                autoComplete="current-password"
                required
              />
            </label>
          )}
          <Button type="submit" disabled={busy}>
            {recovering
              ? busy
                ? "Requesting link…"
                : "Send reset link"
              : busy
                ? "Signing in…"
                : "Sign in"}
          </Button>
          <Button
            type="button"
            variant="link"
            disabled={busy}
            onClick={() => changeMode(!recovering)}
          >
            {recovering ? "Use password sign-in" : "Forgot password?"}
          </Button>
        </form>
      )}
      {userId && (
        <Button type="button" variant="outline" disabled={busy} onClick={() => void signOut()}>
          Sign out
        </Button>
      )}
    </section>
  );
}
