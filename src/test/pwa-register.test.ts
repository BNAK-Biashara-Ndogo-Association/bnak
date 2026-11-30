import { describe, expect, it } from "vitest";
import { isServiceWorkerBlocked as b } from "@/lib/pwa-register";
describe("service worker guard", () => {
  it("allows the published site", () => expect(b("kenya-msme-growth-hub.lovable.app", "", true, false)).toBe(false));
  it("blocks the preview", () => expect(b("id-preview--c493bf31-8793-47b1-bbb8-abae45e2f582.lovable.app", "", true, false)).toBe(true));
  it("blocks dev", () => expect(b("kenya-msme-growth-hub.lovable.app", "", false, false)).toBe(true));
  it("blocks iframes", () => expect(b("kenya-msme-growth-hub.lovable.app", "", true, true)).toBe(true));
  it("honours ?sw=off", () => expect(b("kenya-msme-growth-hub.lovable.app", "?sw=off", true, false)).toBe(true));
  it("blocks lovableproject.com", () => expect(b("x.lovableproject.com", "", true, false)).toBe(true));
});
