import { useState } from "react";
import { useRouter } from "@tanstack/react-router";
import { Loader2 } from "lucide-react";
import { lovable } from "@/integrations/lovable/index";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { GOOGLE_RETURN_KEY, safeGoogleReturn } from "@/lib/google-auth-return";

export function GoogleSignInButton({ destination, disabled = false }: { destination: string; disabled?: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function signIn() {
    if (busy) return;
    setBusy(true); setError("");
    const target = safeGoogleReturn(destination);
    try {
      sessionStorage.setItem(GOOGLE_RETURN_KEY, target);
      const callback = `${window.location.origin}/auth/callback`;
      if (import.meta.env.VITE_BNAK_STANDALONE === "true") {
        const { error } = await supabase.auth.signInWithOAuth({
          provider: "google",
          options: { redirectTo: callback },
        });
        if (error) throw error;
        return;
      }
      const result = await lovable.auth.signInWithOAuth("google", {
        redirect_uri: callback,
      });
      if (result.error) throw result.error;
      if (result.redirected) return;
      const { data, error: accountError } = await supabase.auth.getUser();
      if (accountError || !data.user) throw new Error("Google sign-in could not be confirmed. Please try again.");
      sessionStorage.removeItem(GOOGLE_RETURN_KEY);
      await router.navigate({ href: target });
    } catch (caught) {
      sessionStorage.removeItem(GOOGLE_RETURN_KEY);
      setError(caught instanceof Error ? caught.message : "Google sign-in could not be completed. Please try again.");
    } finally { setBusy(false); }
  }
  return <div className="grid gap-2">
    <Button type="button" variant="google" disabled={disabled || busy} onClick={() => void signIn()} className="h-12 w-full gap-2.5 px-3 text-sm font-medium leading-5 [&_svg]:size-[18px]">
      {busy ? <Loader2 className="animate-spin" aria-hidden="true" /> : <svg aria-hidden="true" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"/><path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"/><path fill="#FBBC05" d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"/><path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"/></svg>}
      Continue with Google
    </Button>
    {error ? <p role="alert" className="text-sm text-destructive">{error}</p> : null}
  </div>;
}
