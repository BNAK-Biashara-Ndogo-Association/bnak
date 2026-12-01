import { expect, test } from "vitest";
import { CERTIFICATE_SIGNATORIES, createMembershipCard } from "./membership-certificate";
test("certificates are signed by the Chairperson and Secretary", () => {
  expect(CERTIFICATE_SIGNATORIES).toEqual([{ title: "Chairperson", name: "Marcos Mwangi" }, { title: "Secretary", name: "Serah Muthoni" }]);
});
test("membership cards export as a PDF", async () => {
  const card = await createMembershipCard({
    holderName: "Amina Wanjiku",
    packageName: "Micro Business",
    number: "500001",
    expiresAt: "2027-12-01T00:00:00.000Z",
  });
  expect(card.type).toBe("application/pdf");
  expect(card.size).toBeGreaterThan(0);
});
