import { describe, expect, it } from "vitest";
import { BIASHARA_MONDAY_FEE, isMondayDate, mondayReference } from "@/lib/biashara-monday-rules";

describe("Biashara Monday rules", () => {
  it("charges KSh 1,000 per session", () => expect(BIASHARA_MONDAY_FEE).toBe(1000));
  it("only accepts Mondays", () => {
    expect(isMondayDate("2026-11-30")).toBe(true);
    expect(isMondayDate("2026-12-01")).toBe(false);
  });
  it("builds a BNAK-BM reference", () => expect(mondayReference("abcdef12-3456-7890-abcd-ef1234567890")).toBe("BNAK-BM-ABCDEF12"));
});
