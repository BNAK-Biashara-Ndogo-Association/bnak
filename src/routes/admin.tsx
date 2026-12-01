import { useEffect, useState, type FormEvent } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useAccount } from "@/components/account-context";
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

function AdminSignIn() {
  const { user, loading } = useAccount();
  const { next } = Route.useSearch();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const userId = user?.id;

  useEffect(() => {
    if (!userId) return;
    let current = true;
    async function checkAccess() {
      try {
        const { data, error: identityError } = await supabase.auth.getUser();
        if (identityError || !data.user || data.user.id !== userId) throw new Error();
        const { data: allowed, error: roleError } = await supabase.rpc("has_role", {
          _user_id: data.user.id,
          _role: "admin",
        });
        if (roleError) throw new Error();
        if (!current) return;
        if (!allowed) {
          setError("This account does not have administrator access.");
          return;
        }
        const to =
          next === "parcel-agents"
            ? "/admin/parcel-agents"
            : next === "biashara-monday"
              ? "/admin/biashara-monday"
              : "/admin/operations";
        await navigate({ to, replace: true });
      } catch {
        if (current)
          setError("Administrator access could not be verified. Please try signing in again.");
      }
    }
    void checkAccess();
    return () => {
      current = false;
    };
  }, [userId, next, navigate]);

  async function signIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setError("");
    setBusy(true);
    try {
      const { error: signInError } = await supabase.auth.signInWithPassword({
        email: String(form.get("email") ?? "").trim(),
        password: String(form.get("password") ?? ""),
      });
      if (signInError) setError(signInError.message);
    } catch {
      setError("Sign-in is unavailable. Please try again.");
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

  return (
    <section className="mx-auto grid max-w-md gap-5 px-5 py-16">
      <h1 className="font-display text-3xl font-extrabold text-primary">Administrator sign-in</h1>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      {loading ? (
        <p role="status">Checking your session…</p>
      ) : user ? (
        <>
          {!error && <p role="status">Checking administrator access…</p>}
          <Button type="button" variant="outline" disabled={busy} onClick={() => void signOut()}>
            Sign out
          </Button>
        </>
      ) : (
        <form className="grid gap-4" onSubmit={signIn}>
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
          <label className="grid gap-1.5 font-semibold">
            Password
            <PasswordInput
              className={inputClass}
              name="password"
              autoComplete="current-password"
              required
            />
          </label>
          <Button type="submit" disabled={busy}>
            {busy ? "Signing in…" : "Sign in"}
          </Button>
        </form>
      )}
    </section>
  );
}
