import { describe, expect, it } from "vitest";

import { businessKycSchema, businessRegistrationSchema, normalizePhone, validateContact, validateMembership } from "@/lib/form-rules";

const VALID = {
  fullName: "Grace Wanjiku",
  phone: "0712345678",
  email: "grace@example.com",
  country: "Kenya",
  gender: "Female",
  ageGroup: "25–35",
  turnoverRange: "KSh 50,000–100,000",
  idType: "National ID",
  idNumber: "01234567",
  businessName: "Grace Traders",
  businessType: "Food",
  premises: "Stall",
  county: "Nyeri",
  constituency: "Nyeri Town",
  ward: "Kiganjo",
  estate: "Ruring'u",
  interests: ["Training"],
  membershipType: "micro",
  companyWebsite: "",
};

describe("Membership application rules", () => {
  it("requires a first and second name in the saved membership name", () => {
    expect(validateMembership({ ...VALID, fullName: "Grace" }).errors["fullName"]).toBe("Enter your first and second names");
    expect(validateMembership({ ...VALID, fullName: " Grace Wanjiku Njeri " }).data?.fullName).toBe("Grace Wanjiku Njeri");
  });
  it("requires a business name and trims surrounding spaces", () => {
    for (const businessName of [undefined, "", "   "]) {
      expect(validateMembership({ ...VALID, businessName }).errors["businessName"]).toBe("Enter your business name");
    }
    expect(validateMembership({ ...VALID, businessName: " Grace Traders " }).data?.businessName).toBe("Grace Traders");
  });
  it("accepts an omitted or blank estate, village or market", () => {
    for (const estate of [undefined, "", "   "]) {
      expect(validateMembership({ ...VALID, estate }).ok).toBe(true);
    }
    expect(validateMembership({ ...VALID, estate: "A" }).errors["estate"]).toBeTruthy();
    expect(validateMembership({ ...VALID, estate: " Ruring'u " }).data?.estate).toBe("Ruring'u");
  });
  it("collects business KYC before applying assisted package requirements", () => {
    const coordinator = { ...VALID, membershipType: "coordinator" };
    expect(businessKycSchema.safeParse(coordinator).success).toBe(true);
    expect(businessKycSchema.safeParse({ ...coordinator, turnoverRange: "" }).success).toBe(false);
    expect(businessRegistrationSchema.safeParse(coordinator).success).toBe(false);
    expect(businessRegistrationSchema.safeParse({ ...coordinator, coordinatorArea: "Gikomba", coordinatorRole: "Market chairperson" }).success).toBe(true);
  });
  it("requires email for self-registration and validates it when provided for assisted registration", () => {
    expect(validateMembership({ ...VALID, email: undefined }).ok).toBe(false);
    expect(validateMembership({ ...VALID, email: undefined }, true).ok).toBe(true);
    expect(validateMembership({ ...VALID, email: " " }, true).ok).toBe(true);
    expect(validateMembership({ ...VALID, email: "not-an-email" }, true).errors["email"]).toBeTruthy();
    expect(validateMembership({ ...VALID, email: "not-an-email" }).ok).toBe(false);
    expect(validateMembership({ ...VALID, email: " applicant@example.org " }).data?.email).toBe("applicant@example.org");
  });
  it("requires an email address for registration", () => {
    expect(validateMembership({ ...VALID, email: "" }).errors["email"]).toBeTruthy();
    expect(validateMembership(VALID).ok).toBe(true);
  });
  it("accepts an optional BNAK member number on assisted registrations", () => {
    expect(validateMembership({ ...VALID, referralInput: "" }, true).ok).toBe(true);
    expect(validateMembership({ ...VALID, referralInput: " bnak-m000123 " }, true).data).toMatchObject({ referralInput: "BNAK-M000123" });
    expect(validateMembership({ ...VALID, referralInput: "12345678" }, true).errors["referralInput"]).toBeTruthy();
    expect(validateMembership({ ...VALID, referralInput: "BNAK-M000123" }).data).not.toHaveProperty("referralInput");
  });
  it("discards the obsolete honeypot value in saved membership drafts", () => {
    const result = validateMembership({ ...VALID, companyWebsite: "https://example.com/" + "x".repeat(500) });
    expect(result.ok).toBe(true);
    expect(result.data).not.toHaveProperty("companyWebsite");
  });
  it("accepts an ID number without either ID photo", () => {
    const result = validateMembership(VALID);
    expect(result.ok).toBe(true);
    expect(result.data?.idNumber).toBe("01234567");
  });
  it("requires an ID number even when old photos are present", () => {
    expect(validateMembership({ ...VALID, idNumber: "", idFrontPath: "a.jpg", idBackPath: "b.jpg" }).ok).toBe(false);
  });
  it("accepts a passport number without photos", () => {
    expect(validateMembership({ ...VALID, idType: "Passport", idNumber: "AK123456" }).ok).toBe(true);
  });
  it("rejects letters in a National ID number", () => {
    expect(validateMembership({ ...VALID, idNumber: "AK123456" }).ok).toBe(false);
  });
  it("accepts an Alien ID number without photos", () => {
    expect(validateMembership({ ...VALID, idType: "Alien ID", idNumber: "1234567" }).ok).toBe(true);
  });
  it("requires ward and premises", () => {
    expect(validateMembership({ ...VALID, ward: "" }).ok).toBe(false);
    expect(validateMembership({ ...VALID, premises: "" }).ok).toBe(false);
  });
  it("requires sex and age bracket", () => {
    expect(validateMembership({ ...VALID, gender: "" }).ok).toBe(false);
    expect(validateMembership({ ...VALID, ageGroup: "" }).ok).toBe(false);
    expect(validateMembership({ ...VALID, gender: "Other" }).ok).toBe(false);
    expect(validateMembership({ ...VALID, ageGroup: "17" }).ok).toBe(false);
  });
  it("accepts Male with an age bracket", () => {
    expect(validateMembership({ ...VALID, gender: "Male", ageGroup: "60+" }).ok).toBe(true);
  });
  it("accepts the new categories and retains Coordinator", () => {
    for (const t of ["micro", "sme", "growth", "enterprise", "coordinator"]) expect(validateMembership({ ...VALID, membershipType: t, registeredBusinessName: "Grace Traders", registrationNumber: "BN-1234", certificatePath: "owner/certificate.pdf", coordinatorArea: "Gikomba market", coordinatorRole: "Business activation agent" }).ok).toBe(true);
    expect(validateMembership({ ...VALID, membershipType: "coordinator" }).ok).toBe(false);
    expect(validateMembership({ ...VALID, membershipType: "individual" }).ok).toBe(false);
  });
  it("rejects a landline phone", () => {
    expect(validateMembership({ ...VALID, phone: "0202345678" }).ok).toBe(false);
  });
});

describe("Contact message rules", () => {
  const VALID_MESSAGE = {
    name: "Peter Otieno",
    email: "peter@example.com",
    phone: "",
    subject: "Loan readiness",
    message: "I need help preparing my records for a SACCO loan.",
    companyWebsite: "",
  };

  it("accepts a complete message with no phone", () => {
    expect(validateContact(VALID_MESSAGE).ok).toBe(true);
  });

  it("requires a subject and a message with some substance", () => {
    const result = validateContact({ ...VALID_MESSAGE, subject: "", message: "hi" });
    expect(result.ok).toBe(false);
    expect(result.errors["subject"]).toBeTruthy();
    expect(result.errors["message"]).toContain("10 characters");
  });

  it("requires an email we can reply to", () => {
    const result = validateContact({ ...VALID_MESSAGE, email: "nope" });
    expect(result.ok).toBe(false);
    expect(result.errors["email"]).toBeTruthy();
  });
});
