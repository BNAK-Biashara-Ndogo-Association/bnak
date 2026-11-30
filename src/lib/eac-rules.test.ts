import { describe, expect, it } from "vitest";
import { eacPackage, recommendEacPackage } from "./eac-rules";

describe("EAC packages", () => {
  it("prices Basic, Standard and Above Standard", () => {
    expect(eacPackage("basic")?.amount).toBe(1000);
    expect(eacPackage("standard")?.amount).toBe(2500);
    expect(eacPackage("above_standard")?.amount).toBe(5000);
  });
  it("recommends Basic for a single-branch bodaboda", () => expect(recommendEacPackage({ businessType: "bodaboda", branches: 1 })).toBe("basic"));
  it("recommends Standard for a single-branch established SME", () => expect(recommendEacPackage({ businessType: "wholesale", branches: 1 })).toBe("standard"));
  it("recommends Above Standard for more than one Kenya branch", () => expect(recommendEacPackage({ businessType: "hawker", branches: 2 })).toBe("above_standard"));
});
