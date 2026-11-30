import { createServerFn } from "@tanstack/react-start";
import { submissionsClient } from "@/lib/site-forms.functions";
import { eventFee, eventRegistrationProfile, eventRegistrationSchema } from "@/lib/event-rules";
import { EVENTS } from "@/lib/site-data";
import { formatIssues, normalizePhone } from "@/lib/form-rules";
import { isReferrerInvalidError, REFERRER_INVALID_MESSAGE } from "@/lib/referral-rules";

export const getEventFees = createServerFn({ method: "GET" }).handler(async () => {
  const { data, error } = await submissionsClient().from("event_fee_settings").select("event_key,is_free,individual_fee,corporate_fee,group_fee");
  if (error) throw new Error("Event fees could not be loaded. Please try again.");
  return data;
});

export const getEventLocations = createServerFn({ method: "GET" }).handler(async () => {
  const { data, error } = await submissionsClient().from("event_locations").select("event_key,location");
  if (error) return [] as { event_key: string; location: string }[];
  return data;
});

export const registerFreeEvent = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => input)
  .handler(async ({ data }) => {
    const parsed = eventRegistrationSchema.safeParse(data);
    if (!parsed.success) return { ok: false as const, errors: formatIssues(parsed.error) };
    const input = parsed.data;
    if (input.companyWebsite) return { ok: false as const, errors: { form: "Please try again." } };
    if (!EVENTS.some((event) => event.date === input.eventKey)) return { ok: false as const, errors: { form: "This event could not be found." } };
    const client = submissionsClient();
    const { data: fees, error: feeError } = await client.from("event_fee_settings").select("event_key,is_free,individual_fee,corporate_fee,group_fee").eq("event_key", input.eventKey).maybeSingle();
    if (feeError || !fees) return { ok: false as const, errors: { form: "Registration opens when this event’s fees are announced." } };
    if (!fees.is_free || eventFee(fees, input.category) !== 0) return { ok: false as const, errors: { form: "Paid registration requires successful payment. M-Pesa is not configured yet." } };
    const id = crypto.randomUUID();
    const { error } = await client.from("event_registrations").insert({
      id, event_key: input.eventKey, full_name: input.fullName, email: input.email,
      phone: normalizePhone(input.phone), category: input.category,
      organisation: input.organisation || null, attendees: input.category === "individual" ? 1 : input.attendees,
      fee: 0, status: "confirmed", ...eventRegistrationProfile(input),
    });
    if (error) return { ok: false as const, errors: isReferrerInvalidError(error.message) ? { referralInput: REFERRER_INVALID_MESSAGE } : { form: "Your registration could not be saved. Please try again." } };
    return { ok: true as const, id };
  });