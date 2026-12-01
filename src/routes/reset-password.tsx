import { createFileRoute, Link } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { useAccount } from "@/components/account-context";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { MIN_PASSWORD_LENGTH } from "@/lib/account-rules";

export const Route = createFileRoute("/reset-password")({
  staticData: { sitemap: false },
  head: () => ({ meta: [
    { title: "Reset your password | BNAK" },
    { name: "robots", content: "noindex" },
    { name: "description", content: "Choose a new password for your BNAK account using your secure recovery email." },
    { property: "og:title", content: "Reset your BNAK password" },
    { property: "og:description", content: "Secure account recovery for BNAK members." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  component: ResetPassword,
});

function ResetPassword() {
  const { user, loading, recoveryUserId, clearRecovery } = useAccount();
  const recovery = !!user && user.id === recoveryUserId;
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);
  async function submit(event: FormEvent) {
    event.preventDefault(); setError("");
    if (!recovery) return;
    if (password.length < MIN_PASSWORD_LENGTH || password !== confirm) { setError("Choose any password with at least 6 characters and enter it twice"); return; }
    setBusy(true);
    try {
      const { data: account, error: accountError } = await supabase.auth.getUser();
      if (accountError || !account.user || account.user.id !== recoveryUserId) throw new Error("Open a new password link from your email.");
      const { error: updateError } = await supabase.auth.updateUser({ password });
      if (updateError) throw updateError;
      setDone(true); setPassword(""); setConfirm("");
      clearRecovery();
    } catch (caught) { setError(caught instanceof Error ? caught.message : "Please try again"); }
    finally { setBusy(false); }
  }
  return <section className="mx-auto max-w-lg px-5 py-16">
    <h1 className="font-display text-3xl font-bold text-primary">{recovery ? "Set your password" : "Reset your password"}</h1>
    {done ? <p role="status" className="mt-5">Your password has been saved. <Link to="/auth" className="text-primary underline">Go to your account</Link></p> : loading ? <p role="status" className="mt-5">Checking your password link…</p> : !recovery ? <p className="mt-5">Open the password link from your email. <Link to="/auth" className="text-primary underline">Request a new link</Link></p> : <form className="mt-6 grid gap-4" onSubmit={(event) => void submit(event)}>
      <label className="font-semibold">New password<input type="password" autoComplete="new-password" required minLength={MIN_PASSWORD_LENGTH} value={password} onChange={(event) => setPassword(event.target.value)} className="mt-2 w-full rounded-lg border bg-background p-3" /><span className="mt-1 block text-xs font-normal text-muted-foreground">Choose any password you want, using at least 6 characters.</span></label>
      <label className="font-semibold">Confirm password<input type="password" autoComplete="new-password" required value={confirm} onChange={(event) => setConfirm(event.target.value)} className="mt-2 w-full rounded-lg border bg-background p-3" /></label>
      {error ? <p role="alert" className="text-destructive">{error}</p> : null}
      <Button type="submit" disabled={busy}>{busy ? "Saving…" : "Save new password"}</Button>
    </form>}
  </section>;
}
