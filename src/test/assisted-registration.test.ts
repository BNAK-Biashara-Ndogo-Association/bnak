import { describe, expect, it } from "vitest";
import { canProvisionApplicant } from "@/lib/assisted-registration-rules";

describe("Assisted registration", () => {
  it("does not create the applicant before verified payment", () => {
    const application = { registered_by: "helper", user_id: null, payment_status: "pending", status: "new", payment_reference: null };
    expect(canProvisionApplicant(application)).toBe(false);
    expect(canProvisionApplicant({ ...application, payment_status: "recorded", status: "verified", payment_reference: "REAL-RECEIPT" })).toBe(true);
    expect(canProvisionApplicant({ ...application, payment_status: "recorded", status: "verified" })).toBe(false);
  });
  it("does not provision self registrations or repeat applicant accounts", () => {
    const paid = { registered_by: "helper", user_id: null, payment_status: "recorded", status: "verified", payment_reference: "REAL-RECEIPT" };
    expect(canProvisionApplicant({ ...paid, registered_by: null })).toBe(false);
    expect(canProvisionApplicant({ ...paid, user_id: "existing-applicant" })).toBe(false);
  });
});