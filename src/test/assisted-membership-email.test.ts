import { beforeEach, describe, expect, it, vi } from "vitest";

const { from, getUserById, createUser, resend } = vi.hoisted(() => ({
  from: vi.fn(), getUserById: vi.fn(), createUser: vi.fn(), resend: vi.fn(),
}));
vi.mock("@/integrations/supabase/client.server", () => ({
  supabaseAdmin: { from, auth: { admin: { getUserById, createUser } } },
}));
vi.mock("@/lib/site-forms.functions", () => ({ submissionsClient: () => ({ auth: { resend } }) }));

import { completePaidAssistedMembership } from "@/lib/assisted-membership.server";

const applicant = { id: "application-id", email: "applicant@example.com" };
const paidApplication = {
  ...applicant, user_id: null, registered_by: "helper-id", full_name: "Applicant",
  payment_status: "recorded", status: "verified", payment_reference: "receipt",
};

function mockRecords(application: unknown, payment: unknown) {
  const read = (data: unknown) => ({
    select: vi.fn().mockReturnThis(), eq: vi.fn().mockReturnThis(), limit: vi.fn().mockReturnThis(),
    maybeSingle: vi.fn().mockResolvedValue({ data, error: null }),
  });
  const link = { eq: vi.fn().mockReturnThis(), is: vi.fn().mockResolvedValue({ error: null }) };
  const update = vi.fn().mockReturnValue(link);
  from.mockImplementation((table: string) => table === "membership_applications"
    ? { ...read(application), update } : read(payment));
  return update;
}

describe("confirmation email for assisted membership", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    getUserById.mockResolvedValue({ data: { user: null } });
    createUser.mockResolvedValue({ data: { user: applicant }, error: null });
    resend.mockResolvedValue({ error: null });
  });

  it("emails the applicant only after linking their paid registration", async () => {
    const update = mockRecords(paidApplication, { id: "payment-id" });
    await completePaidAssistedMembership(applicant.id);
    expect(createUser).toHaveBeenCalledWith(expect.objectContaining({ id: applicant.id, email: applicant.email, email_confirm: false }));
    expect(update).toHaveBeenCalledWith(expect.objectContaining({ user_id: applicant.id, payment_status: "recorded" }));
    expect(update).toHaveBeenCalledBefore(resend);
    expect(resend).toHaveBeenCalledWith({ type: "signup", email: applicant.email, options: { emailRedirectTo: "https://biasharandogo.com/auth" } });
  });

  it("requires a verified receipt before creating an account or emailing", async () => {
    mockRecords(paidApplication, null);
    await expect(completePaidAssistedMembership(applicant.id)).rejects.toThrow("verified membership payment");
    expect(createUser).not.toHaveBeenCalled();
    expect(resend).not.toHaveBeenCalled();
  });

  it("skips an email already sent when a paid callback is repeated", async () => {
    mockRecords({ ...paidApplication, user_id: applicant.id }, { id: "payment-id" });
    getUserById.mockResolvedValue({ data: { user: { ...applicant, confirmation_sent_at: "2026-12-01T00:00:00Z" } } });
    await completePaidAssistedMembership(applicant.id);
    expect(createUser).not.toHaveBeenCalled();
    expect(resend).not.toHaveBeenCalled();
  });
});
