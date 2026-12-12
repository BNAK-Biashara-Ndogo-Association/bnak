import { describe, expect, it } from "vitest";
import { partnerApplicationSchema, partnerFee, commissionIsActive, commissionReviewSchema, filterPublicPartners, type PublicPartner } from "@/lib/partner-rules";

const base = { applicationId: crypto.randomUUID(), companyName: "Acme Ltd", organisationType: "Limited company", registrationNumber: "PVT-123", contactPerson: "Jane", position: "CEO", phone: "0712345678", email: "a@b.co", areaDescription: "We want to supply affordable seeds to traders in our county and co-host training days.", tier: "national" as const };
describe("partner registration", () => {
  it("charges County Partner KSh 150,000 and National Partner KSh 200,000", () => {
    expect(partnerFee("county")).toBe(150000);
    expect(partnerFee("national")).toBe(200000);
  });
  it("accepts a free-text area of partnership", () => { expect(partnerApplicationSchema.safeParse(base).success).toBe(true); });
  it("requires business or organisation type for the public directory", () => { expect(partnerApplicationSchema.safeParse({ ...base, organisationType: "" }).success).toBe(false); });
  it("still requires the partner registration number", () => { expect(partnerApplicationSchema.safeParse({ ...base, registrationNumber: "" }).success).toBe(false); });
  it("county partner needs a county", () => { expect(partnerApplicationSchema.safeParse({ ...base, tier: "county" }).success).toBe(false); });
  it("requires the area of partnership to be described", () => { expect(partnerApplicationSchema.safeParse({ ...base, areaDescription: "   " }).success).toBe(false); });
  it("rejects an over-long description", () => { expect(partnerApplicationSchema.safeParse({ ...base, areaDescription: "x".repeat(601) }).success).toBe(false); });
});

describe("public partner directory filters", () => {
  const partners: PublicPartner[] = [
    { id: "1", partner_name: "Nakuru Farm Supplies", partnership_level: "county", county: "Nakuru", area_of_partnership: "Affordable seeds and farmer training", organisation_type: "Limited company" },
    { id: "2", partner_name: "Kenya Business Finance", partnership_level: "national", county: null, area_of_partnership: "Business finance and bookkeeping", organisation_type: "SACCO" },
  ];
  const empty = { name: "", level: "all", county: "all", area: "", organisationType: "all" };
  it("filters by partner name", () => { expect(filterPublicPartners(partners, { ...empty, name: "nakuru" }).map((p) => p.id)).toEqual(["1"]); });
  it("filters by partnership level", () => { expect(filterPublicPartners(partners, { ...empty, level: "national" }).map((p) => p.id)).toEqual(["2"]); });
  it("includes national partners in every county result", () => { expect(filterPublicPartners(partners, { ...empty, county: "Nakuru" }).map((p) => p.id)).toEqual(["1", "2"]); });
  it("filters by the partner's own area description", () => { expect(filterPublicPartners(partners, { ...empty, area: "bookkeeping" }).map((p) => p.id)).toEqual(["2"]); });
  it("filters by organisation type", () => { expect(filterPublicPartners(partners, { ...empty, organisationType: "Limited company" }).map((p) => p.id)).toEqual(["1"]); });
});

describe("partner KYC carries no commission questions", () => {
  it("rejects commission details in partner KYC (they belong on KAZI listings)", () => { expect(partnerApplicationSchema.safeParse({ ...base, commissionProgramme: { products: "Seeds" } }).success).toBe(false); });
  it("only approved arrangements are active", () => { expect(commissionIsActive("pending")).toBe(false); expect(commissionIsActive("rejected")).toBe(false); expect(commissionIsActive("not_requested")).toBe(false); expect(commissionIsActive("approved")).toBe(true); });
  it("does not allow applicants to submit approval", () => { expect(partnerApplicationSchema.safeParse({ ...base, commission_status: "approved" }).success).toBe(false); });
  it("limits review to defined states", () => { expect(commissionReviewSchema.safeParse({ id: base.applicationId, status: "paid" }).success).toBe(false); });
});
