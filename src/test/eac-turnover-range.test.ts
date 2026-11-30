import { describe, expect, it } from "vitest";
import { eacApplicationSchema } from "@/lib/eac-rules";
import { TURNOVER_RANGES } from "@/lib/form-rules";

const application = {
  submissionId: "2e37f7ad-93d7-4f24-a2a1-e09f2f9bd2f5",
  fullName: "Amina Njeri",
  email: "amina@example.com",
  phone: "+254712345678",
  country: "Uganda",
  citizenConfirmed: true,
  region: "Central",
  town: "Kampala",
  gender: "Female",
  ageGroup: "25–35",
  idType: "Passport",
  businessName: "Amina General Traders",
  businessType: "retail_shop",
  kenyaCounty: "Nairobi",
  kenyaConstituency: "Kamukunji",
  kenyaWard: "Eastleigh North",
  kenyaLocation: "Eastleigh Market",
  branches: 1,
  documents: [],
  documentsMissing: true,
  package: "standard",
  disclaimerAccepted: true,
} as const;

describe("EAC monthly turnover range", () => {
  it("accepts whole years of operation above 100", () => {
    expect(eacApplicationSchema.safeParse({ ...application, turnoverRange: TURNOVER_RANGES[0], yearsOperating: "125" }).success).toBe(true);
  });

  it("is required", () => {
    expect(eacApplicationSchema.safeParse(application).success).toBe(false);
  });

  it.each(TURNOVER_RANGES)("accepts %s", (turnoverRange) => {
    expect(eacApplicationSchema.safeParse({ ...application, turnoverRange }).success).toBe(true);
  });

  it("rejects a value outside the six approved ranges", () => {
    expect(eacApplicationSchema.safeParse({ ...application, turnoverRange: "KSh 2M" }).success).toBe(false);
  });
});
