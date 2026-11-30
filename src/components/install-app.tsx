import { Download, MonitorDown, Share, Smartphone } from "lucide-react";
import { useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

type InstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

declare global {
  interface Window { __bnakInstallPrompt?: InstallPromptEvent | null }
}

export const installPromptCaptureScript = `window.addEventListener('beforeinstallprompt',function(e){e.preventDefault();window.__bnakInstallPrompt=e;window.dispatchEvent(new Event('bnak-install-ready'));});`;

const DISMISS_KEY = "bnak-install-dismissed";

function isStandalone() {
  const nav = window.navigator as Navigator & { standalone?: boolean };
  return window.matchMedia("(display-mode: standalone)").matches || nav.standalone === true;
}

/** Shows a one-time install popup on first visit (Android/desktop native prompt, iPhone Safari guide). */
export function InstallPromptBanner() {
  const [open, setOpen] = useState(false);
  const [ios, setIos] = useState(false);

  useEffect(() => {
    if (isStandalone() || window.self !== window.top) return;
    try {
      const last = Number(localStorage.getItem(DISMISS_KEY) || 0);
      if (last && Date.now() - last < 3 * 86400000) return;
    } catch { /* ignore */ }
    const ua = navigator.userAgent;
    const isIos = /iPhone|iPad|iPod/i.test(ua);
    if (isIos) {
      setIos(true);
      const t = setTimeout(() => setOpen(true), 2500);
      return () => clearTimeout(t);
    }
    const show = () => setOpen(true);
    if (window.__bnakInstallPrompt) show();
    window.addEventListener("bnak-install-ready", show);
    return () => window.removeEventListener("bnak-install-ready", show);
  }, []);

  function dismiss() {
    try { localStorage.setItem(DISMISS_KEY, String(Date.now())); } catch { /* ignore */ }
    setOpen(false);
  }

  async function install() {
    const prompt = window.__bnakInstallPrompt;
    if (!prompt) return dismiss();
    window.__bnakInstallPrompt = null;
    setOpen(false);
    await prompt.prompt();
    const choice = await prompt.userChoice;
    if (choice.outcome !== "accepted") dismiss();
  }

  if (!open) return null;
  return (
    <div role="dialog" aria-label="Install BNAK app" className="fixed inset-x-3 bottom-20 z-[60] mx-auto max-w-md rounded-2xl border bg-background p-4 shadow-xl md:bottom-6">
      <div className="flex items-start gap-3">
        <Download className="mt-0.5 h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
        <div className="min-w-0 flex-1">
          <p className="font-semibold text-primary">Install the BNAK app</p>
          {ios ? (
            <p className="mt-1 text-sm text-muted-foreground">In Safari, tap <Share className="inline h-4 w-4" aria-label="Share" /> Share, then <strong>Add to Home Screen</strong>.</p>
          ) : (
            <p className="mt-1 text-sm text-muted-foreground">Add BNAK to your home screen for quick access, even offline.</p>
          )}
          <div className="mt-3 flex gap-2">
            {!ios && <Button type="button" size="sm" onClick={() => void install()}>Install</Button>}
            <Button type="button" size="sm" variant="outline" onClick={dismiss}>{ios ? "Got it" : "Not now"}</Button>
            <ShareAppButton className="h-9 px-3 text-sm" />
          </div>
        </div>
      </div>
    </div>
  );
}

export function InstallAppButton({ className }: { className?: string }) {
  const [installPrompt, setInstallPrompt] = useState<InstallPromptEvent | null>(null);
  const [installed, setInstalled] = useState(false);
  const [showGuide, setShowGuide] = useState(false);

  useEffect(() => {
    const displayMode = window.matchMedia("(display-mode: standalone)");
    const updateInstalled = () => {
      const appleNavigator = window.navigator as Navigator & { standalone?: boolean };
      setInstalled(displayMode.matches || appleNavigator.standalone === true);
    };
    const savePrompt = (event: Event) => {
      event.preventDefault();
      setInstallPrompt(event as InstallPromptEvent);
    };
    const completeInstall = () => {
      setInstalled(true);
      setInstallPrompt(null);
    };

    updateInstalled();
    if (window.__bnakInstallPrompt) setInstallPrompt(window.__bnakInstallPrompt);
    const readyPrompt = () => { if (window.__bnakInstallPrompt) setInstallPrompt(window.__bnakInstallPrompt); };
    window.addEventListener("bnak-install-ready", readyPrompt);
    window.addEventListener("beforeinstallprompt", savePrompt);
    window.addEventListener("appinstalled", completeInstall);
    displayMode.addEventListener("change", updateInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", savePrompt);
      window.removeEventListener("appinstalled", completeInstall);
      window.removeEventListener("bnak-install-ready", readyPrompt);
      displayMode.removeEventListener("change", updateInstalled);
    };
  }, []);

  async function install() {
    if (installed) return;
    if (!installPrompt) {
      setShowGuide(true);
      return;
    }

    const prompt = installPrompt;
    setInstallPrompt(null);
    window.__bnakInstallPrompt = null;
    await prompt.prompt();
    const choice = await prompt.userChoice;
    if (choice.outcome === "accepted") setInstalled(true);
  }

  return (
    <>
      <Button
        type="button"
        variant="outline"
        onClick={() => void install()}
        disabled={installed}
        className={cn("gap-2", className)}
      >
        <Download className="h-4 w-4" aria-hidden="true" />
        {installed ? "BNAK app installed" : "Install BNAK app"}
      </Button>

      <Dialog open={showGuide} onOpenChange={setShowGuide}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Install BNAK on your device</DialogTitle>
            <DialogDescription>No Play Store or App Store is needed. Use your browser’s installation option.</DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 text-sm">
            <div className="flex gap-3 rounded-xl bg-secondary p-4">
              <Share className="mt-0.5 h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
              <div>
                <h3 className="font-sans text-sm font-bold text-primary">iPhone or iPad</h3>
                <ol className="mt-1 list-decimal space-y-1 pl-4 text-muted-foreground">
                  <li>Open BNAK in <strong>Safari</strong> (not inside WhatsApp, and not in a <strong>Private</strong> tab).</li>
                  <li>Tap the <strong>Share</strong> button <Share className="inline h-4 w-4" aria-label="Share icon" /> at the bottom of the screen.</li>
                  <li>Scroll down and tap <strong>Add to Home Screen</strong>, then tap <strong>Add</strong>.</li>
                </ol>
                <p className="mt-2 text-xs text-muted-foreground">iPhones do not show an automatic install button — these steps are the only way.</p>
              </div>
            </div>
            <div className="flex gap-3 rounded-xl bg-secondary p-4">
              <Smartphone className="mt-0.5 h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
              <div>
                <h3 className="font-sans text-sm font-bold text-primary">Android</h3>
                <p className="mt-1 text-muted-foreground">Open the browser menu, then tap <strong>Install app</strong> or <strong>Add to Home screen</strong>.</p>
              </div>
            </div>
            <div className="flex gap-3 rounded-xl bg-secondary p-4">
              <MonitorDown className="mt-0.5 h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
              <div>
                <h3 className="font-sans text-sm font-bold text-primary">Computer</h3>
                <p className="mt-1 text-muted-foreground">Look for the install icon in the address bar, or open the browser menu and choose <strong>Install BNAK</strong>.</p>
              </div>
            </div>
          </div>
          <p className="text-xs text-muted-foreground">If you are viewing BNAK inside a preview, open the published website first. Once installed, recently opened pages stay available offline and update automatically.</p>
        </DialogContent>
      </Dialog>
    </>
  );
}

export const SHARE_APP_TEXT = "Join BNAK — Biashara Ndogo Association of Kenya. Open the link and install the BNAK app on your phone, no Play Store or App Store needed:";

export function ShareAppButton({ className }: { className?: string }) {
  const [copied, setCopied] = useState(false);
  async function share() {
    const url = "https://biasharandogo.com/";
    if (navigator.share) {
      try { await navigator.share({ title: "BNAK app", text: SHARE_APP_TEXT, url }); return; }
      catch (e) { if ((e as DOMException).name === "AbortError") return; }
    }
    window.open(`https://wa.me/?text=${encodeURIComponent(`${SHARE_APP_TEXT} ${url}`)}`, "_blank", "noopener");
    try { await navigator.clipboard.writeText(url); setCopied(true); setTimeout(() => setCopied(false), 2500); } catch { /* optional */ }
  }
  return (
    <Button type="button" variant="outline" onClick={() => void share()} className={cn("gap-2", className)}>
      <Share className="h-4 w-4" aria-hidden="true" />
      {copied ? "Link copied" : "Share BNAK app"}
    </Button>
  );
}
