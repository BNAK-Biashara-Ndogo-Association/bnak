import { useEffect, useRef, useState } from "react";
import { useRouter } from "@tanstack/react-router";
import { Loader2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { GOOGLE_RETURN_KEY, safeGoogleReturn } from "@/lib/google-auth-return";

type GoogleSignInProps = { destination: string; disabled?: boolean; signUp?: boolean };
type GoogleIdentity = {
  initialize(options: {
    client_id: string;
    nonce: string;
    callback: (response: { credential: string }) => void;
  }): void;
  renderButton(container: HTMLElement, options: { text: "continue_with" | "signup_with"; size: "large"; width: number }): void;
};

let googleIdentityLoad: Promise<GoogleIdentity> | undefined;

function loadGoogleIdentity() {
  googleIdentityLoad ??= new Promise<GoogleIdentity>((resolve, reject) => {
    const script = document.createElement("script");
    script.src = "https://accounts.google.com/gsi/client";
    script.async = true;
    script.onload = () => {
      const identity = (window as Window & { google?: { accounts: { id: GoogleIdentity } } }).google?.accounts.id;
      if (identity) resolve(identity);
      else reject(new Error("Google sign-in is unavailable."));
    };
    script.onerror = () => reject(new Error("Google sign-in could not load."));
    document.head.append(script);
  }).catch((error) => {
    googleIdentityLoad = undefined;
    throw error;
  });
  return googleIdentityLoad;
}

function GoogleIdentityButton({ clientId, destination, disabled, signUp }: GoogleSignInProps & { clientId: string }) {
  const router = useRouter();
  const containerRef = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    let active = true;
    let submitted = false;
    const onButtonLoad = () => { if (active) setReady(true); };
    container.addEventListener("load", onButtonLoad, true);
    setReady(false);
    setError("");

    async function renderButton(element: HTMLDivElement) {
      const nonce = btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(32))));
      const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(nonce));
      const hashedNonce = Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
      const identity = await loadGoogleIdentity();
      if (!active) return;
      identity.initialize({
        client_id: clientId,
        nonce: hashedNonce,
        callback: async ({ credential }) => {
          if (!active || submitted || element.inert) return;
          submitted = true;
          const entry = router.state.location.href;
          setBusy(true);
          setError("");
          try {
            const { error } = await supabase.auth.signInWithIdToken({ provider: "google", token: credential, nonce });
            if (error) throw error;
            const { data, error: accountError } = await supabase.auth.getUser();
            if (accountError || !data.user) throw new Error("Google sign-in could not be confirmed.");
            if (active || router.state.location.href === entry) await router.navigate({ href: safeGoogleReturn(destination) });
          } catch {
            if (active) setError("Google sign-in could not be completed. Please try again.");
          } finally {
            if (active) setBusy(false);
          }
        },
      });
      identity.renderButton(element, { text: signUp ? "signup_with" : "continue_with", size: "large", width: Math.min(400, element.clientWidth) });
    }

    void renderButton(container).catch(() => {
      if (active) setError("Google sign-in could not load. Please try again.");
    });
    return () => {
      active = false;
      container.removeEventListener("load", onButtonLoad, true);
      container.replaceChildren();
    };
  }, [clientId, destination, router, signUp]);

  return (
    <div className="grid gap-2">
      <div ref={containerRef} className={ready && !error ? "flex min-h-10 justify-center" : "h-0 overflow-hidden"} inert={disabled || busy || !ready || !!error} />
      {busy && <p role="status" className="text-sm">Signing in with Google…</p>}
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      {(!ready || error) && <GoogleRedirectButton destination={destination} disabled={!!disabled || busy} signUp={!!signUp} />}
    </div>
  );
}

export function GoogleSignInButton(props: GoogleSignInProps) {
  const clientId = import.meta.env["VITE_GOOGLE_CLIENT_ID"]?.trim();
  if (clientId) {
    return <GoogleIdentityButton {...props} clientId={clientId} />;
  }
  return <GoogleRedirectButton {...props} />;
}

function GoogleRedirectButton({ destination, disabled = false, signUp }: GoogleSignInProps) {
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
      const hostname = window.location.hostname;
      if (hostname.endsWith(".lovable.app") || hostname.endsWith(".lovable.dev") || hostname.endsWith(".lovableproject.com")) {
        const { lovable } = await import("@/integrations/lovable/index");
        const result = await lovable.auth.signInWithOAuth("google", { redirect_uri: callback });
        if (result.error) throw result.error;
        if ("redirected" in result && result.redirected) return;
        const { data, error: accountError } = await supabase.auth.getUser();
        if (accountError || !data.user) throw new Error("Google sign-in could not be confirmed.");
        sessionStorage.removeItem(GOOGLE_RETURN_KEY);
        await router.navigate({ href: target });
        return;
      }
      const { error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: { redirectTo: callback },
      });
      if (error) throw error;
    } catch (caught) {
      sessionStorage.removeItem(GOOGLE_RETURN_KEY);
      setError(caught instanceof Error ? caught.message : "Google sign-in could not be completed. Please try again.");
    } finally { setBusy(false); }
  }
  return <div className="grid gap-2">
    <Button type="button" variant="google" disabled={disabled || busy} onClick={() => void signIn()} className="h-12 w-full gap-2.5 px-3 text-sm font-medium leading-5 [&_svg]:size-[18px]">
      {busy ? <Loader2 className="animate-spin" aria-hidden="true" /> : <svg aria-hidden="true" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"/><path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"/><path fill="#FBBC05" d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"/><path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"/></svg>}
      {signUp ? "Sign up with Google" : "Continue with Google"}
    </Button>
    {error ? <p role="alert" className="text-sm text-destructive">{error}</p> : null}
  </div>;
}
