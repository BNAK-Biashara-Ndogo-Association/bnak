import { z } from "zod";

import { normalizePhone } from "@/lib/form-rules";

export const PARCEL_SERVICE_TYPES = ["pickup", "delivery", "both"] as const;
export const AGENT_SERVICE_CATEGORIES = ["parcel", "cash", "both"] as const;
export const CASH_SERVICE_TYPES = ["cash_in", "cash_out", "both"] as const;
export const CASH_SERVICE_LABELS: Record<string, string> = { cash_in: "Cash-in", cash_out: "Cash-out", both: "Cash-in and Cash-out" };
export const PARCEL_REVIEW_STATUSES = ["approved", "rejected", "info_requested"] as const;

export const PARCEL_SERVICE_LABELS: Record<(typeof PARCEL_SERVICE_TYPES)[number], string> = {
  pickup: "Parcel Pickup Agent",
  delivery: "Parcel Delivery Agent",
  both: "Pickup and Delivery Agent",
};

export const PARCEL_PREMISES_TYPES = [
  "Retail shop",
  "Kiosk",
  "Supermarket or minimart",
  "Pharmacy",
  "Cyber or office",
  "Petrol station",
  "Home",
  "Warehouse",
  "Transport or logistics business",
  "Individual / mobile service",
  "Other",
] as const;

export const parcelAgentSchema = z.object({
  fullName: z.string().trim().min(2, "Enter your full name").max(100),
  phone: z.string().trim().max(20).refine((value) => /^(?:\+?254|0)(?:7|1)\d{8}$/.test(normalizePhone(value)), "Use a Kenyan number, e.g. 0712 345 678"),
  email: z.union([z.literal(""), z.string().trim().email("Enter a valid email address").max(255)]),
  county: z.string().trim().min(2, "Choose your county").max(60),
  constituency: z.string().trim().min(2, "Enter your constituency").max(80),
  ward: z.string().trim().min(2, "Enter your ward").max(80),
  location: z.string().trim().min(2, "Enter your estate, village or business location").max(120),
  businessName: z.string().trim().max(120).optional(),
  premisesType: z.string().trim().max(80).optional(),
  serviceCategory: z.enum(AGENT_SERVICE_CATEGORIES).default("parcel"),
  serviceType: z.union([z.enum(PARCEL_SERVICE_TYPES), z.literal("")]).optional(),
  cashServiceType: z.union([z.enum(CASH_SERVICE_TYPES), z.literal("")]).optional(),
  operatingHours: z.string().trim().min(3, "Enter your operating hours").max(120),
  companyWebsite: z.string().max(500).optional(),
}).superRefine((value, context) => {
  if (value.serviceCategory !== "cash" && !value.serviceType) {
    context.addIssue({ code: "custom", path: ["serviceType"], message: "Choose parcel pickup, delivery or both" });
  }
  if (value.serviceCategory !== "parcel" && !value.cashServiceType) {
    context.addIssue({ code: "custom", path: ["cashServiceType"], message: "Choose cash-in, cash-out or both" });
  }
});

export const cashAuthorizationSchema = z.object({
  id: z.string().uuid(),
  providerName: z.string().trim().min(2, "Enter the authorizing provider").max(120),
  authorizationReference: z.string().trim().min(3, "Enter the provider's authorization reference").max(200),
});

type AgentServices = { service_category: string; service_type: string; cash_service_type: string | null };

export function agentServiceLabel(application: AgentServices): string {
  const labels: string[] = [];
  if (application.service_category !== "cash") labels.push(PARCEL_SERVICE_LABELS[application.service_type as keyof typeof PARCEL_SERVICE_LABELS] ?? "Parcel services");
  if (application.service_category !== "parcel") labels.push(CASH_SERVICE_LABELS[application.cash_service_type ?? ""] ?? "Cash services");
  return labels.join(" · ");
}

export function cashServicesActive(application: { service_category: string; status: string; cash_authorization_status: string }): boolean {
  return application.service_category !== "parcel" && application.status === "approved" && application.cash_authorization_status === "authorized";
}

export function matchesAgentService(application: AgentServices, filter: string): boolean {
  if (filter === "all") return true;
  if (filter === "both") return application.service_category === "both";
  if (filter === "parcel" || filter === "cash") return application.service_category === filter || application.service_category === "both";
  if (filter === "pickup" || filter === "delivery") return application.service_category !== "cash" && (application.service_type === filter || application.service_type === "both");
  return application.service_category !== "parcel" && (application.cash_service_type === filter || application.cash_service_type === "both");
}

export const parcelAgentReviewSchema = z.object({
  id: z.string().uuid("Choose a valid application"),
  status: z.enum(PARCEL_REVIEW_STATUSES),
  adminNotes: z.string().trim().max(2000, "Notes must be under 2,000 characters").optional(),
}).superRefine((value, context) => {
  if (value.status === "info_requested" && (value.adminNotes?.length ?? 0) < 5) {
    context.addIssue({ code: "custom", path: ["adminNotes"], message: "Explain what additional information is needed" });
  }
});

export function whatsappDigits(phone: string): string {
  const digits = normalizePhone(phone).replace(/^\+/, "");
  return digits.startsWith("0") ? `254${digits.slice(1)}` : digits;
}

export type ParcelAgentInput = z.input<typeof parcelAgentSchema>;
