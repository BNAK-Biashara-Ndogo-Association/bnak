import { describe, expect, it } from "vitest";
import { moduleLoadRecoveryScript } from "@/lib/module-load-recovery";

function recovery() {
  const handlers = new Map<string, (event: unknown) => void>();
  const storage = new Map<string, string>();
  let reloads = 0;
  const window: { addEventListener: (name: string, handler: (event: unknown) => void) => void; location: { reload: () => void }; __bnakRecoverModuleLoad?: (error: unknown) => void } = { addEventListener: (name, handler) => handlers.set(name, handler), location: { reload: () => { reloads++; } } };
  const sessionStorage = { getItem: (key: string) => storage.get(key) ?? null, setItem: (key: string, value: string) => storage.set(key, value) };
  new Function("window", "sessionStorage", moduleLoadRecoveryScript)(window, sessionStorage);
  return { dispatch: (name: string, event: unknown) => handlers.get(name)?.(event), caught: (error: unknown) => window.__bnakRecoverModuleLoad?.(error), reloads: () => reloads };
}

describe("Module loading recovery", () => {
  it("recovers lazy module failures caught by the router without requiring an unhandled rejection", () => {
    const state = recovery();
    state.caught(new TypeError("Importing a module script failed."));
    expect(state.reloads()).toBe(1);
  });
  it("shares the one-reload limit between router and bootstrap failures", () => {
    const state = recovery();
    state.caught(new TypeError("Importing a module script failed."));
    state.dispatch("unhandledrejection", { reason: new TypeError("Importing a module script failed.") });
    state.caught(new TypeError("Importing a module script failed."));
    expect(state.reloads()).toBe(1);
  });
  it("recovers the reported Safari bootstrap failure before React mounts", () => {
    const state = recovery();
    state.dispatch("unhandledrejection", { reason: new TypeError("Importing a module script failed.") });
    expect(state.reloads()).toBe(1);
  });
  it("never repeatedly reloads for a persistent module failure", () => {
    const state = recovery();
    for (let attempt = 0; attempt < 3; attempt++) state.dispatch("error", { message: "Failed to fetch dynamically imported module: /entry.js" });
    expect(state.reloads()).toBe(1);
  });
  it("leaves unrelated application errors to their normal error handling", () => {
    const state = recovery();
    state.dispatch("error", { message: "Invalid applicant details" });
    expect(state.reloads()).toBe(0);
  });
});