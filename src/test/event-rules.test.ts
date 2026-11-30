import { describe, expect, it } from "vitest";
import { eventFee, eventRegistrationSchema } from "@/lib/event-rules";

describe("Event-specific fees", () => {
  it("free events need no registration payment in every category", () => {
    const free = { event_key: "2026-12-03", is_free: true, individual_fee: null, corporate_fee: null, group_fee: null };
    for (const category of ["individual", "corporate", "group"] as const) expect(eventFee(free, category)).toBe(0);
  });
  it("does not invent a fee for an unconfigured event", () => {
    expect(eventFee(undefined, "individual")).toBeNull();
  });
  it("uses the fee from each event and category, not a universal rate", () => {
    const first = { event_key: "one", is_free: false, individual_fee: 200, corporate_fee: 700, group_fee: 1500 };
    const second = { ...first, event_key: "two", individual_fee: 500 };
    expect(eventFee(first, "individual")).toBe(200);
    expect(eventFee(first, "corporate")).toBe(700);
    expect(eventFee(first, "group")).toBe(1500);
    expect(eventFee(second, "individual")).toBe(500);
  });
  it("allows visitors to register without a membership number", () => {
    expect(eventRegistrationSchema.safeParse(full).success).toBe(true);
  });
  it("requires a membership number only when the attendee says they are a BNAK member", () => {
    expect(eventRegistrationSchema.safeParse({ ...full, isMember: true, memberNumber: "" }).success).toBe(false);
    expect(eventRegistrationSchema.safeParse({ ...full, isMember: true, memberNumber: "BNAK-M-500123" }).success).toBe(true);
  });
  it("accepts only the seven listed age brackets", () => {
    for (const ageBracket of ["Under 18", "18–24", "25–34", "35–44", "45–54", "55–64", "65+"]) expect(eventRegistrationSchema.safeParse({ ...full, ageBracket }).success).toBe(true);
    expect(eventRegistrationSchema.safeParse({ ...full, ageBracket: "25–35" }).success).toBe(false);
  });
  it("accepts physical or online attendance and requires the terms", () => {
    expect(eventRegistrationSchema.safeParse({ ...full, attendanceType: "online" }).success).toBe(true);
    expect(eventRegistrationSchema.safeParse({ ...full, attendanceType: "hybrid" }).success).toBe(false);
    expect(eventRegistrationSchema.safeParse({ ...full, termsAccepted: false }).success).toBe(false);
  });
});

const full = { eventKey: "2026-12-03", fullName: "Jane Wanjiku", email: "jane@example.com", phone: "0711422163", category: "individual", organisation: "", attendees: 1, gender: "Female", ageBracket: "25–34", county: "Nairobi", constituency: "Kasarani", ward: "Roysambu", businessType: "Retail & trade", isMember: false, memberNumber: "", attendanceType: "physical", updatesConsent: true, termsAccepted: true };