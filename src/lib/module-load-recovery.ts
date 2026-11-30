// Runs before the application entry point so recovery also works before React mounts.
// A short session-scoped retry window prevents reload loops on a persistent outage.
export const moduleLoadRecoveryScript = String.raw`(() => {
  const key = 'bnak-module-load-retry';
  const recover = (event) => {
    const message = String(event.reason?.message || event.message || '');
    if (!/Importing a module script failed|Failed to fetch dynamically imported module|error loading dynamically imported module|Loading chunk .* failed/i.test(message)) return;
    try {
      const previous = Number(sessionStorage.getItem(key) || 0);
      const now = Date.now();
      if (previous && now - previous < 60000) return;
      sessionStorage.setItem(key, String(now));
    } catch { return; }
    window.location.reload();
  };
  // Router boundaries catch lazy-import failures before global rejection listeners see them.
  window.__bnakRecoverModuleLoad = (error) => recover({ reason: error });
  window.addEventListener('error', recover);
  window.addEventListener('unhandledrejection', recover);
})();`;

export function recoverCaughtModuleLoad(error: unknown) {
  if (typeof window === "undefined") return;
  const recoveryWindow = window as Window & { __bnakRecoverModuleLoad?: (error: unknown) => void };
  recoveryWindow.__bnakRecoverModuleLoad?.(error);
}