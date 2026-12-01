import { describe, expect, it } from "vitest";
import { canAutosaveDraft, DRAFT_MAX_AGE_MS, newestKenyaDraft, parseDraft, type KenyaDraft } from "@/lib/registration-draft";

describe("registration drafts", () => {
  it("preserves saved answers while the account is still restoring", () => {
    expect(canAutosaveDraft("member-a", null, false)).toBe(false);
    expect(canAutosaveDraft("member-b", "member-a", false)).toBe(false);
  });
  it("never overwrites saved progress before the user chooses to proceed", () => {
    expect(canAutosaveDraft("member-a", "member-a", true)).toBe(false);
    expect(canAutosaveDraft("member-a", "member-a", false)).toBe(true);
  });
  const now = 1_000_000_000_000;
  it("restores a switched package and its answers while the older package save is finishing", () => {
    const remote: KenyaDraft = { kind: "kenya", tier: "micro", step: 2, values: { businessName: "Amina Traders" }, savedAt: now + 1 };
    const local: KenyaDraft = { ...remote, tier: "genz", savedAt: now, pendingSync: true };
    expect(newestKenyaDraft(local, remote)).toBe(local);
    expect(newestKenyaDraft({ ...local, pendingSync: false }, remote)).toBe(remote);
  });
  it("restores a saved Kenya package and step", () => {
    const d = parseDraft(JSON.stringify({ kind: "kenya", tier: "sme", step: 1, values: { membershipType: "sme" }, savedAt: now }), "kenya", now);
    expect(d).toMatchObject({ tier: "sme", step: 1 });
  });
  it("keeps one stable application ID across saved KYC retries", () => {
    const applicationId = "8b4dd38b-2d53-4de4-bf4c-67c83916e071";
    const d = parseDraft(JSON.stringify({ kind: "kenya", applicationId, tier: "micro", step: 2, values: { fullName: "Amina" }, savedAt: now }), "kenya", now);
    expect(d).toMatchObject({ applicationId, step: 2 });
  });
  it("restores the entered ID number without losing leading zeros", () => {
    const d = parseDraft(JSON.stringify({ kind: "kenya", tier: "micro", step: 1, values: { idNumber: "01234567" }, savedAt: now }), "kenya", now);
    expect(d).toMatchObject({ step: 1, values: { idNumber: "01234567" } });
  });
  it("keeps the EAC country and package", () => {
    const d = parseDraft(JSON.stringify({ kind: "eac", package: "standard", country: "Uganda", step: 2, form: {}, docs: [], missing: false, savedAt: now }), "eac", now);
    expect(d).toMatchObject({ package: "standard", country: "Uganda", step: 2 });
  });
  it("preserves the EAC application ID when continuing saved registration", () => {
    const applicationId = "8b4dd38b-2d53-4de4-bf4c-67c83916e071";
    const d = parseDraft(JSON.stringify({ kind: "eac", applicationId, package: "standard", country: "Uganda", step: 1, form: {}, docs: [], missing: false, savedAt: now }), "eac", now);
    expect(d).toMatchObject({ applicationId, step: 1 });
  });
  it("drops drafts older than 30 days", () => {
    expect(parseDraft(JSON.stringify({ kind: "kenya", tier: "sme", step: 0, values: {}, savedAt: now - DRAFT_MAX_AGE_MS - 1 }), "kenya", now)).toBeNull();
  });
  it("does not mix Kenya and EAC drafts", () => {
    expect(parseDraft(JSON.stringify({ kind: "kenya", tier: "sme", step: 0, values: {}, savedAt: now }), "eac", now)).toBeNull();
  });
});
