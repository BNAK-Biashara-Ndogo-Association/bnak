import { describe, expect, it } from "vitest";
import {
  accountModeForRegistration,
  parseRegistrationMode,
  shouldAskRegistrationTarget,
} from "@/lib/registration-mode";

describe("Register self or other", () => {
  it("accepts only self and other", () => {
    expect(parseRegistrationMode("self")).toBe("self");
    expect(parseRegistrationMode("other")).toBe("other");
    expect(parseRegistrationMode("someone-else")).toBeUndefined();
    expect(parseRegistrationMode(undefined)).toBeUndefined();
  });

  it("opens the chosen registration form directly without asking who again", () => {
    expect(accountModeForRegistration("self")).toBe("create");
    expect(accountModeForRegistration("other")).toBe("signin");
    expect(accountModeForRegistration(undefined)).toBe("signin");
    expect(shouldAskRegistrationTarget("self")).toBe(false);
    expect(shouldAskRegistrationTarget("other")).toBe(false);
    expect(shouldAskRegistrationTarget(undefined)).toBe(true);
  });
});
