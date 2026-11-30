import { expect, test } from "vitest";
import { CERTIFICATE_SIGNATORIES } from "./membership-certificate";
test("certificates are signed by the Chairperson and Secretary", () => {
  expect(CERTIFICATE_SIGNATORIES).toEqual([{ title: "Chairperson", name: "Marcos Mwangi" }, { title: "Secretary", name: "Serah Muthoni" }]);
});
