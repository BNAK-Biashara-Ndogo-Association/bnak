import { ReferralField } from "@/components/referral-field";
import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Button } from "@/components/ui/button";
import { Link } from "@tanstack/react-router";
import { EVENT_AGE_BRACKETS, EVENT_ATTENDANCE_TYPES, EVENT_CATEGORIES, eventFee, type EventFees } from "@/lib/event-rules";
import { GENDER_OPTIONS } from "@/lib/form-rules";
import { BUSINESS_TYPES, COUNTIES } from "@/lib/site-data";
import { registerFreeEvent } from "@/lib/events.functions";
import { startEventMpesaPayment } from "@/lib/mpesa.functions";
import { MpesaPaymentStatusPanel } from "@/components/mpesa-payment-status";
import type { MpesaPaymentSession } from "@/lib/mpesa-rules";
import type { FieldErrors } from "@/lib/form-rules";

const fieldClass = "mt-1 w-full rounded-lg border bg-background px-3 py-2 text-base";

export function EventRegistration({ eventKey, eventTitle, fees }: { eventKey: string; eventTitle?: string; fees: EventFees | undefined }) {
  const sendFree = useServerFn(registerFreeEvent);
  const sendPaid = useServerFn(startEventMpesaPayment);
  const [open, setOpen] = useState(false);
  const [values, setValues] = useState({ fullName: "", phone: "", email: "", category: "individual" as typeof EVENT_CATEGORIES[number], organisation: "", attendees: 1, companyWebsite: "",
    referralInput: "", referredByMember: false, gender: "", ageBracket: "", county: "", constituency: "", ward: "", businessType: "", isMember: false, memberNumber: "", attendanceType: "physical", updatesConsent: false, termsAccepted: false });
  const set = (patch: Partial<typeof values>) => setValues({ ...values, ...patch });
  const err = (key: string) => errors[key] ? <span className="block font-normal text-destructive">{errors[key]}</span> : null;
  const [errors, setErrors] = useState<FieldErrors>({});
  const [busy, setBusy] = useState(false);
  const [confirmation, setConfirmation] = useState("");
  const [paymentSession, setPaymentSession] = useState<MpesaPaymentSession | null>(null);
  const [registrationId, setRegistrationId] = useState("");
  const fee = eventFee(fees, values.category);

  if (!fees) return <p className="mt-4 text-sm text-muted-foreground">Fees and registration opening to be announced.</p>;
  if (confirmation) return <p role="status" className="mt-4 rounded-lg bg-secondary p-4 text-sm text-primary">Your free-event registration is confirmed. Reference: {confirmation}</p>;
  if (paymentSession) return <MpesaPaymentStatusPanel session={paymentSession} purpose="event" reference={registrationId.slice(0, 8).toUpperCase()} />;
  return <div className="mt-4">
    <p className="text-sm font-semibold text-primary">{fees.is_free ? "FREE EVENT – No registration fee." : "Paid event"}</p>
    {!fees.is_free ? <ul className="mt-2 grid gap-1 text-sm">
      {EVENT_CATEGORIES.map((category) => {
        const amount = eventFee(fees, category);
        return <li key={category}>PAID EVENT – {category.toUpperCase()}: {amount === null ? "Not available" : `KSh ${amount.toLocaleString("en-KE")}`}</li>;
      })}
    </ul> : null}
    <Button className="mt-3" variant="outline" aria-expanded={open} onClick={() => setOpen(!open)}>{open ? "Close" : "Register for event"}</Button>
    {open ? <form className="mt-4 grid gap-3" onSubmit={async (event) => {
      event.preventDefault(); setBusy(true); setErrors({});
      try {
        if (fees.is_free) {
          const result = await sendFree({ data: { ...values, eventKey } });
          if (result.ok) setConfirmation(result.id.slice(0, 8).toUpperCase());
          else setErrors(result.errors);
        } else {
          const result = await sendPaid({ data: { ...values, eventKey } });
          if (result.ok) {
            setRegistrationId(result.registrationId);
            setPaymentSession(result.session);
          } else setErrors(result.errors);
        }
      } catch { setErrors({ form: "Registration could not be saved. Please try again." }); }
      finally { setBusy(false); }
    }}>
      <p className="text-sm text-muted-foreground">Members and non-members are welcome.</p>
      <fieldset><legend className="text-sm font-semibold">Registration category</legend><div className="mt-2 flex flex-wrap gap-2">
        {EVENT_CATEGORIES.map((category) => <Button key={category} type="button" variant={values.category === category ? "default" : "outline"} aria-pressed={values.category === category} onClick={() => setValues({ ...values, category })} className="capitalize">{category}</Button>)}
      </div></fieldset>
      {errors["category"] ? <p className="text-sm text-destructive">{errors["category"]}</p> : null}
      {!fees.is_free ? <><p className="text-sm font-semibold">{fee === null ? "This category is not available." : `Registration fee: KSh ${fee.toLocaleString("en-KE")}`}</p><p className="text-sm text-muted-foreground">You’ll receive an M-Pesa prompt on your phone. Your registration is confirmed once your payment is verified.</p></> : null}
      {([['fullName','Full name','text'],['email','Email address','email'],['phone','M-Pesa phone number','tel']] as const).map(([key,label,type]) => <label key={key} className="text-sm font-semibold">{label} *<input required type={type} className={fieldClass} value={values[key]} onChange={(event) => setValues({ ...values, [key]: event.target.value })} />{errors[key] ? <span className="block text-destructive">{errors[key]}</span> : null}</label>)}
      {values.category !== "individual" ? <>
        <label className="text-sm font-semibold">{values.category === "corporate" ? "Organisation *" : "Group name (optional)"}<input className={fieldClass} required={values.category === "corporate"} value={values.organisation} onChange={(event) => setValues({ ...values, organisation: event.target.value })} /></label>
        <label className="text-sm font-semibold">Number of attendees *<input type="number" required min={1} max={1000} className={fieldClass} value={values.attendees} onChange={(event) => setValues({ ...values, attendees: Number(event.target.value) })} /></label>
      </> : null}
      <label className="text-sm font-semibold">Gender *<select required className={fieldClass} value={values.gender} onChange={(e) => set({ gender: e.target.value })}><option value="">Choose</option>{GENDER_OPTIONS.map((g) => <option key={g}>{g}</option>)}</select>{err("gender")}</label>
      <label className="text-sm font-semibold">Age bracket *<select required className={fieldClass} value={values.ageBracket} onChange={(e) => set({ ageBracket: e.target.value })}><option value="">Choose</option>{EVENT_AGE_BRACKETS.map((a) => <option key={a}>{a}</option>)}</select>{err("ageBracket")}</label>
      <label className="text-sm font-semibold">County *<select required className={fieldClass} value={values.county} onChange={(e) => set({ county: e.target.value })}><option value="">Choose</option>{COUNTIES.map((c) => <option key={c}>{c}</option>)}</select>{err("county")}</label>
      <label className="text-sm font-semibold">Constituency *<input required className={fieldClass} value={values.constituency} onChange={(e) => set({ constituency: e.target.value })} />{err("constituency")}</label>
      <label className="text-sm font-semibold">Ward *<input required className={fieldClass} value={values.ward} onChange={(e) => set({ ward: e.target.value })} />{err("ward")}</label>
      {values.category === "individual" ? <label className="text-sm font-semibold">Business / organisation (optional)<input className={fieldClass} value={values.organisation} onChange={(e) => set({ organisation: e.target.value })} /></label> : null}
      <label className="text-sm font-semibold">Business type *<select required className={fieldClass} value={values.businessType} onChange={(e) => set({ businessType: e.target.value })}><option value="">Choose</option>{BUSINESS_TYPES.map((b) => <option key={b}>{b}</option>)}</select>{err("businessType")}</label>
      <fieldset><legend className="text-sm font-semibold">BNAK member? *</legend><div className="mt-2 flex gap-2">{[true, false].map((v) => <Button key={String(v)} type="button" variant={values.isMember === v ? "default" : "outline"} aria-pressed={values.isMember === v} onClick={() => set({ isMember: v })}>{v ? "Yes" : "No"}</Button>)}</div></fieldset>
      {values.isMember ? <label className="text-sm font-semibold">Membership number *<input required className={fieldClass} value={values.memberNumber} onChange={(e) => set({ memberNumber: e.target.value })} placeholder="e.g. BNAK-M-500123" />{err("memberNumber")}</label> : null}
      <ReferralField value={values.referralInput} onChoice={(yes) => setValues((v) => ({ ...v, referredByMember: yes }))} onChange={(value) => setValues((v) => ({ ...v, referralInput: value }))} error={errors["referralInput"]} />
      <label className="text-sm font-semibold">Event<input readOnly className={`${fieldClass} bg-muted`} value={eventTitle ?? eventKey} /></label>
      <fieldset><legend className="text-sm font-semibold">Attendance type *</legend><div className="mt-2 flex gap-2">{EVENT_ATTENDANCE_TYPES.map((t) => <Button key={t} type="button" className="capitalize" variant={values.attendanceType === t ? "default" : "outline"} aria-pressed={values.attendanceType === t} onClick={() => set({ attendanceType: t })}>{t}</Button>)}</div>{err("attendanceType")}</fieldset>
      <label className="flex items-start gap-2 text-sm"><input type="checkbox" className="mt-1 h-5 w-5 accent-primary" checked={values.updatesConsent} onChange={(e) => set({ updatesConsent: e.target.checked })} />I agree to receive BNAK event and programme updates by SMS, WhatsApp or email.</label>
      <label className="flex items-start gap-2 text-sm"><input type="checkbox" required className="mt-1 h-5 w-5 accent-primary" checked={values.termsAccepted} onChange={(e) => set({ termsAccepted: e.target.checked })} /><span>I accept the <Link to="/terms" className="font-semibold text-primary underline">BNAK Platform Terms &amp; Conditions</Link> *{err("termsAccepted")}</span></label>
      <input aria-hidden="true" tabIndex={-1} autoComplete="off" className="hidden" value={values.companyWebsite} onChange={(event) => setValues({ ...values, companyWebsite: event.target.value })} />
      {errors["form"] ? <p role="alert" className="text-sm text-destructive">{errors["form"]}</p> : null}
      <Button type="submit" disabled={busy || (!fees.is_free && fee === null)}>{busy ? "Preparing…" : fees.is_free ? "Confirm free registration" : "Pay with M-Pesa"}</Button>
    </form> : null}
  </div>;
}
