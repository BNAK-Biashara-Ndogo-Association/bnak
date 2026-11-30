import { describe, expect, it } from "vitest";

import { SITE, telHref } from "@/lib/site-data";

describe("clickable contact details", () => {
  it("turns the office number into a calling-screen link", () => {
    expect(telHref(SITE.phone)).toBe("tel:+254711422163");
  });

  it("keeps an already international number unchanged", () => {
    expect(telHref("+254 711 422 163")).toBe("tel:+254711422163");
  });

  it("exposes both addresses as mailto targets", () => {
    expect(SITE.email).toBe("partnerships@biasharandogo.com");
    expect(SITE.infoEmail).toBe("info@biashandogo.com");
  });
});
