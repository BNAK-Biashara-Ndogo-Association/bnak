import { describe, expect, it } from "vitest";
import { isServiceWorkerBlocked as b } from "@/lib/pwa-register";
describe("service worker guard", () => {
  it("allows the published site", () => expect(b("biasharandogo.com", "", true, false)).toBe(false));
  it("blocks the preview", () => expect(b("id-preview--branch.example.test", "", true, false)).toBe(true));
  it("blocks dev", () => expect(b("biasharandogo.com", "", false, false)).toBe(true));
  it("blocks iframes", () => expect(b("biasharandogo.com", "", true, true)).toBe(true));
  it("honours ?sw=off", () => expect(b("biasharandogo.com", "?sw=off", true, false)).toBe(true));
});
