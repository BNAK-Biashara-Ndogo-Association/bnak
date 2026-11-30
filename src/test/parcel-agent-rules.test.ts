import { describe, expect, it } from "vitest";

import { cashAuthorizationSchema, cashServicesActive, matchesAgentService, parcelAgentReviewSchema, parcelAgentSchema, whatsappDigits } from "@/lib/parcel-agent-rules";

const VALID = {
  fullName: "Mary Njeri",
  phone: "0712 345 678",
  email: "",
  county: "Nakuru",
  constituency: "Nakuru Town West",
  ward: "Rhoda",
  location: "Free Area Estate",
  businessName: "",
  premisesType: "Retail shop",
  serviceType: "both",
  operatingHours: "Mon–Sat, 8:00 AM–6:00 PM",
  companyWebsite: "",
};

describe("Parcel agent application rules", () => {
  it("accepts Pickup, Delivery and Both with optional email and business name blank", () => {
    for (const serviceType of ["pickup", "delivery", "both"]) {
      expect(parcelAgentSchema.safeParse({ ...VALID, serviceType }).success).toBe(true);
    }
  });

  it.each(["fullName", "phone", "county", "constituency", "ward", "location", "operatingHours"])("requires %s", (field) => {
    expect(parcelAgentSchema.safeParse({ ...VALID, [field]: "" }).success).toBe(false);
  });

  it("rejects an unknown agent service", () => {
    expect(parcelAgentSchema.safeParse({ ...VALID, serviceType: "storage" }).success).toBe(false);
  });

  it("validates an email only when one is supplied", () => {
    expect(parcelAgentSchema.safeParse({ ...VALID, email: "not-an-email" }).success).toBe(false);
  });

  it("requires an explanation when requesting additional information", () => {
    const id = crypto.randomUUID();
    expect(parcelAgentReviewSchema.safeParse({ id, status: "info_requested", adminNotes: "" }).success).toBe(false);
    expect(parcelAgentReviewSchema.safeParse({ id, status: "info_requested", adminNotes: "Please confirm your exact pickup location." }).success).toBe(true);
  });

  it("formats Kenyan phone numbers for WhatsApp without a leading plus", () => {
    expect(whatsappDigits("+254 712 345 678")).toBe("254712345678");
    expect(whatsappDigits("0712 345 678")).toBe("254712345678");
  });

  it("accepts Parcel, Cash or Both in one application", () => {
    for (const serviceCategory of ["parcel", "cash", "both"]) {
      expect(parcelAgentSchema.safeParse({ ...VALID, serviceCategory, cashServiceType: "cash_in" }).success).toBe(true);
    }
    expect(parcelAgentSchema.safeParse({ ...VALID, serviceCategory: "other" }).success).toBe(false);
  });

  it("allows cash-in, cash-out or both without a parcel selection", () => {
    for (const cashServiceType of ["cash_in", "cash_out", "both"]) {
      expect(parcelAgentSchema.safeParse({ ...VALID, serviceCategory: "cash", serviceType: "", cashServiceType }).success).toBe(true);
    }
    expect(parcelAgentSchema.safeParse({ ...VALID, serviceCategory: "cash", cashServiceType: "deposit_loan" }).success).toBe(false);
  });

  it("requires both selections for combined services", () => {
    expect(parcelAgentSchema.safeParse({ ...VALID, serviceCategory: "both", cashServiceType: "" }).success).toBe(false);
    expect(parcelAgentSchema.safeParse({ ...VALID, serviceCategory: "both", serviceType: "", cashServiceType: "cash_in" }).success).toBe(false);
    expect(parcelAgentSchema.safeParse({ ...VALID, serviceCategory: "both", cashServiceType: "both" }).success).toBe(true);
  });

  it("keeps business name, email and premises optional", () => {
    expect(parcelAgentSchema.safeParse({ ...VALID, businessName: "", email: "", premisesType: "" }).success).toBe(true);
  });

  it("does not activate cash on administrator approval alone", () => {
    expect(cashServicesActive({ service_category: "cash", status: "approved", cash_authorization_status: "pending" })).toBe(false);
    expect(cashServicesActive({ service_category: "cash", status: "approved", cash_authorization_status: "authorized" })).toBe(true);
    expect(cashServicesActive({ service_category: "both", status: "rejected", cash_authorization_status: "authorized" })).toBe(false);
    expect(cashServicesActive({ service_category: "parcel", status: "approved", cash_authorization_status: "authorized" })).toBe(false);
  });

  it("requires provider identity and authorization reference", () => {
    const id = crypto.randomUUID();
    expect(cashAuthorizationSchema.safeParse({ id, providerName: "", authorizationReference: "" }).success).toBe(false);
    expect(cashAuthorizationSchema.safeParse({ id, providerName: "Test Provider", authorizationReference: "AUTH-123" }).success).toBe(true);
  });

  it("filters combined agents under both service categories and their selected services", () => {
    const agent = { service_category: "both", service_type: "pickup", cash_service_type: "cash_in" };
    for (const filter of ["parcel", "cash", "both", "pickup", "cash_in"]) expect(matchesAgentService(agent, filter)).toBe(true);
    for (const filter of ["delivery", "cash_out"]) expect(matchesAgentService(agent, filter)).toBe(false);
    expect(matchesAgentService({ ...agent, service_category: "cash", service_type: "both" }, "pickup")).toBe(false);
  });
});
