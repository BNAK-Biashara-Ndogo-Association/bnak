import { createFileRoute, Link, useRouter } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { useServerFn } from "@tanstack/react-start";
import { useAccount } from "@/components/account-context";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { GOOGLE_RETURN_KEY, googleReturnAfterSignIn } from "@/lib/google-auth-return";
import { getMembershipWelcome } from "@/lib/registration.functions";

export const Route = createFileRoute("/auth_/callback")({
  staticData: { sitemap: false },
  head: () => ({ meta: [
    { title: "Complete Google sign-in — BNAK" },
    { name: "description", content: "Securely complete Google sign-in and return to your BNAK registration." },
    { property: "og:title", content: "Complete Google sign-in — BNAK" },
    { property: "og:description", content: "Securely return to your selected BNAK membership registration." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  component: GoogleCallback,
});

function GoogleCallback() {
  const { user, loading } = useAccount();
  const router = useRouter();
  const loadMembershipWelcome = useServerFn(getMembershipWelcome);
  const [error, setError] = useState("");
  useEffect(() => {
    if (loading) return;
    let current = true;
    void (async () => {
      const { data, error: accountError } = await supabase.auth.getUser();
      if (!current) return;
      if (accountError || !data.user) { setError("Google sign-in was not completed. Please return to sign in and try again."); return; }
      let membership: Awaited<ReturnType<typeof loadMembershipWelcome>>;
      try {
        membership = await loadMembershipWelcome({ data: {} });
      } catch {
        if (current) setError("Your membership status could not be checked. Please return to sign in and try again.");
        return;
      }
      if (!current) return;
      const destination = googleReturnAfterSignIn(sessionStorage.getItem(GOOGLE_RETURN_KEY), membership.found);
      sessionStorage.removeItem(GOOGLE_RETURN_KEY);
      await router.navigate({ href: destination, replace: true });
    })();
    return () => { current = false; };
  }, [loading, user?.id, router, loadMembershipWelcome]);
  return <section className="mx-auto grid max-w-lg gap-4 px-5 py-16 text-center">
    <h1 className="font-display text-2xl font-bold text-primary">Completing your BNAK sign-in</h1>
    {error ? <><p role="alert" className="text-destructive">{error}</p><Button asChild variant="outline"><Link to="/auth">Back to sign in</Link></Button></> : <Loader2 className="mx-auto animate-spin text-primary" aria-label="Completing Google sign-in" />}
  </section>;
}