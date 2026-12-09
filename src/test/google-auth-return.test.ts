import { describe, expect, it } from "vitest";
import { googleRegistrationTarget, googleReturnAfterSignIn, safeGoogleReturn } from "@/lib/google-auth-return";

describe("Google registration return", () => {
  it("retains Startup Plus after signing in or creating an account", () => {
    expect(googleRegistrationTarget({ tier: "startup" })).toBe("/join?tier=startup&who=self");
    expect(googleRegistrationTarget({ partner: "national" })).toBe("/partners?tier=national#register");
    expect(safeGoogleReturn("/partners?tier=county#register")).toBe("/partners?tier=county#register");
    expect(googleRegistrationTarget({ tier: "coordinator" })).toBe("/join?tier=coordinator&who=self");
    expect(safeGoogleReturn("/join?tier=startup&who=self")).toBe("/join?tier=startup&who=self");
  });
  it("returns the signed-in helper to the selected assisted registration", () => {
    const destination = googleRegistrationTarget({ tier: "startup", who: "other" });
    expect(destination).toBe("/join?tier=startup&who=other");
    expect(safeGoogleReturn(destination)).toBe(destination);
    expect(safeGoogleReturn("/join?who=other")).toBe("/join?who=other");
  });
  it.each(["self", "other"] as const)("retains Gen Z Business for %s registration", (who) => {
    const destination = `/join?tier=genz&who=${who}`;
    expect(googleRegistrationTarget({ tier: "genz", who })).toBe(destination);
    expect(safeGoogleReturn(destination)).toBe(destination);
  });
  it("retains an EAC package and citizenship", () => {
    expect(safeGoogleReturn("/member/eac?package=basic&country=Uganda")).toBe("/member/eac?package=basic&country=Uganda");
    expect(googleRegistrationTarget({ tier: "micro", eacCountry: "Uganda" })).toBe("/member/eac?country=Uganda");
    expect(safeGoogleReturn("/member/eac?country=Uganda")).toBe("/member/eac?country=Uganda");
  });
  it("returns KAZI visitors to the marketplace", () => {
    expect(googleRegistrationTarget({ kazi: "1" })).toBe("/kazi");
    expect(safeGoogleReturn("/kazi")).toBe("/kazi");
  });
  it("returns regular sign-ins to their account without carrying query parameters", () => {
    expect(safeGoogleReturn("/auth")).toBe("/auth");
    expect(safeGoogleReturn("/auth?next=https://example.com")).toBe("/auth");
  });
  it("takes active members to their account instead of an unfinished self-registration", () => {
    expect(googleReturnAfterSignIn("/join?tier=micro&who=self", true)).toBe("/auth?tier=micro&who=self");
    expect(googleReturnAfterSignIn("/join", true)).toBe("/auth");
    expect(googleReturnAfterSignIn("/join?tier=micro&who=self", false)).toBe("/join?tier=micro&who=self");
  });
  it("keeps assisted and non-membership Google destinations unchanged for active members", () => {
    expect(googleReturnAfterSignIn("/join?tier=micro&who=other", true)).toBe("/join?tier=micro&who=other");
    expect(googleReturnAfterSignIn("/partners?tier=county#register", true)).toBe("/partners?tier=county#register");
    expect(googleReturnAfterSignIn("/kazi", true)).toBe("/kazi");
  });
  it("rejects external and unknown return destinations", () => {
    for (const path of ["https://example.org", "//example.org", "/admin/operations", "/\\example.org", null]) expect(safeGoogleReturn(path)).toBe("/join");
  });
});
