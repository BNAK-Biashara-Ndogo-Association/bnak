import { z } from "zod";

export const MEMBERSHIP_REVIEW_STATUSES = ["new", "under_review", "info_requested", "verified", "rejected"] as const;
export const LOAN_REVIEW_STATUSES = ["new", "under_review", "info_requested", "sent_to_lender", "rejected"] as const;
export const CONTACT_STATUSES = ["new", "in_progress", "resolved"] as const;
export const EVENT_REGISTRATION_STATUSES = ["pending_payment", "confirmed", "cancelled", "attended"] as const;
export const PARTNERSHIP_STATUSES = ["pending", "approved", "inactive", "withdrawn"] as const;
export const PAYMENT_METHODS = ["mpesa", "bank", "cash", "other"] as const;

const id = z.string().uuid();
const notes = z.string().trim().max(2000);

function requireInformationRequestNotes<T extends { status: string; adminNotes: string }>(value: T, context: z.RefinementCtx) {
  if (value.status === "info_requested" && value.adminNotes.length < 10) {
    context.addIssue({ code: "custom", path: ["adminNotes"], message: "Explain the information the applicant must provide (at least 10 characters)." });
  }
}

export const membershipReviewSchema = z.object({
  id,
  status: z.enum(MEMBERSHIP_REVIEW_STATUSES),
  adminNotes: notes,
}).strict().superRefine(requireInformationRequestNotes);

export const membershipPaymentSchema = z.object({
  id,
  paymentMethod: z.enum(PAYMENT_METHODS),
  paymentReference: z.string().trim().min(3, "Enter the real payment reference.").max(120),
}).strict();

export const loanReviewSchema = z.object({
  id,
  status: z.enum(LOAN_REVIEW_STATUSES),
  adminNotes: notes,
}).strict().superRefine(requireInformationRequestNotes);

export const contactStatusSchema = z.object({ id, status: z.enum(CONTACT_STATUSES) }).strict();
export const eventRegistrationStatusSchema = z.object({ id, status: z.enum(EVENT_REGISTRATION_STATUSES) }).strict();
export const partnershipReviewSchema = z.object({
  id,
  status: z.enum(PARTNERSHIP_STATUSES),
  expiresAt: z.union([z.string().datetime({ offset: true }), z.literal("")]),
  adminNotes: notes,
}).strict();

const optionalFee = z.number().int().min(0).max(1_000_000).nullable();
export const eventFeeSettingsSchema = z.object({
  eventKey: z.string().min(1),
  isFree: z.boolean(),
  individualFee: optionalFee,
  corporateFee: optionalFee,
  groupFee: optionalFee,
}).strict().superRefine((value, context) => {
  if (value.isFree) return;
  for (const key of ["individualFee", "corporateFee", "groupFee"] as const) {
    if (value[key] === 0) context.addIssue({ code: "custom", path: [key], message: "Use a positive fee or leave this category unavailable." });
  }
});

export function normalizeEventFees(value: z.infer<typeof eventFeeSettingsSchema>) {
  return {
    event_key: value.eventKey,
    is_free: value.isFree,
    individual_fee: value.isFree ? 0 : value.individualFee,
    corporate_fee: value.isFree ? 0 : value.corporateFee,
    group_fee: value.isFree ? 0 : value.groupFee,
  };
}

export function membershipIsActive(application: { status: string; payment_status: string }) {
  return application.status === "verified" && application.payment_status === "recorded";
}

export function adminOverviewCounts(data: {
  memberships: readonly { status: string; payment_status: string }[];
  eacApplications: readonly unknown[];
  loans: readonly { status: string }[];
  partnerApplications: readonly { partnership_status: string }[];
  eventRegistrations: readonly unknown[];
  contactMessages: readonly { status: string }[];
}) {
  return {
    memberships: data.memberships.length,
    activeMemberships: data.memberships.filter(membershipIsActive).length,
    membershipReviews: data.memberships.filter((application) => application.status !== "verified" && application.status !== "rejected").length,
    membershipPayments: data.memberships.filter((application) => application.status !== "rejected" && application.payment_status !== "recorded").length,
    eacApplications: data.eacApplications.length,
    loanReviews: data.loans.filter((application) => ["new", "under_review", "info_requested"].includes(application.status)).length,
    partnerReviews: data.partnerApplications.filter((application) => application.partnership_status === "pending").length,
    eventRegistrations: data.eventRegistrations.length,
    openMessages: data.contactMessages.filter((message) => message.status !== "resolved").length,
  };
}

export function eventConfirmationAllowed(fee: number, status: string, verifiedPaymentCount: number) {
  return status !== "confirmed" || fee === 0 || verifiedPaymentCount > 0;
}
