// The only place the app-shell service worker is registered. Never registers in dev or previews.
const PREVIEW_LABEL = /^(?:id-preview|preview)(?:-[a-z0-9]+)?--.+$/;
const PREVIEW_DOMAINS = [".lovable.app", ".gpt-eng.com", ".gptengineer.run"];

export function isServiceWorkerBlocked(hostname: string, search: string, prod: boolean, inIframe: boolean) {
  const host = hostname.toLowerCase();
  const label = host.split(".")[0] ?? "";
  if (!prod || inIframe || new URLSearchParams(search).get("sw") === "off") return true;
  if (PREVIEW_DOMAINS.some((d) => host.endsWith(d)) && (PREVIEW_LABEL.test(label) || /^project--.+-dev$/.test(label))) return true;
  return ["lovableproject.com", "lovableproject-dev.com", "beta.lovable.dev"].some((d) => host === d || host.endsWith(`.${d}`));
}

async function unregisterAppWorker() {
  const regs = await navigator.serviceWorker.getRegistrations();
  await Promise.all(regs.filter((r) => [r.active, r.waiting, r.installing].some((w) => w?.scriptURL.endsWith("/sw.js"))).map((r) => r.unregister()));
}

export function registerBnakServiceWorker() {
  if (typeof window === "undefined" || !("serviceWorker" in navigator)) return;
  let inIframe = true;
  try { inIframe = window.self !== window.top; } catch { inIframe = true; }
  if (isServiceWorkerBlocked(window.location.hostname, window.location.search, import.meta.env.PROD, inIframe)) {
    void unregisterAppWorker();
    return;
  }
  let refreshing = false;
  const hadController = Boolean(navigator.serviceWorker.controller);
  navigator.serviceWorker.addEventListener("controllerchange", () => {
    if (!hadController || refreshing) return;
    refreshing = true;
    window.location.reload();
  });
  void navigator.serviceWorker.register("/sw.js", { scope: "/" }).then((reg) => {
    setInterval(() => void reg.update(), 60 * 60 * 1000);
  });
}
