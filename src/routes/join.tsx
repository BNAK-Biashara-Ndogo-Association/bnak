import { pageSeo } from "@/lib/seo";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { Briefcase, Camera, Check, FileUp, HelpCircle, ImageIcon, MessageCircle, ChevronLeft, ChevronRight, Loader2, Package, User, UserPlus } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";

import { PageHeader } from "@/components/site-parts";
import { GoogleSignInButton } from "@/components/google-sign-in-button";
import { DiscardRegistrationButton, SavedRegistrationChoice } from "@/components/saved-registration-choice";
import { Button } from "@/components/ui/button";
import { useAccount } from "@/components/account-context";
import { supabase } from "@/integrations/supabase/client";
import {
  AGE_OPTIONS,
  GENDER_OPTIONS,
  ID_TYPES,
  assistedAboutSchema,
  stepAboutSchema,
  stepBusinessSchema,
  businessKycSchema,
  businessRegistrationSchema,
  TURNOVER_RANGES,
  validateMembership,
  validateWith,
  type FieldErrors,
  type MembershipInput,
} from "@/lib/form-rules";
import { ALL_MEMBERSHIP_TIERS, JOIN_MEMBERSHIP_TIERS, BUSINESS_CATEGORIES, COUNTIES, SITE, FEE_LABEL, INTERESTS, getMembershipTier, PREMISES } from "@/lib/site-data";
import { PARTNERSHIP_FEES } from "@/lib/site-data";
import { EAC_COUNTRIES, EAC_PACKAGES } from "@/lib/eac-rules";
import { parseRegistrationMode, type RegistrationMode } from "@/lib/registration-mode";
import { googleRegistrationTarget } from "@/lib/google-auth-return";
import { clearDraft, loadDraft, newestKenyaDraft, saveDraft, type EacDraft, type KenyaDraft } from "@/lib/registration-draft";
import { MpesaPaymentStatusPanel } from "@/components/mpesa-payment-status";
import { useStepHistory } from "@/hooks/use-step-history";
import { MpesaPhoneChoice } from "@/components/mpesa-phone-choice";
import { getGuestMembershipCheckout, submitAssistedMembership, submitGuestMembership, submitMembership } from "@/lib/site-forms.functions";
import { clearAssistedKycDraft, clearKenyaKycDraft, getAssistedKycDraft, getKenyaKycDraft, saveAssistedKycDraft, saveKenyaKycDraft } from "@/lib/registration.functions";
import { startGuestMembershipPayment, startMembershipMpesaPayment } from "@/lib/mpesa.functions";
import { membershipDiscount } from "@/lib/membership-discount";
import { MembershipDiscountField } from "@/components/membership-discount-field";
import type { MpesaPaymentSession } from "@/lib/mpesa-rules";
import { EXISTING_MEMBERSHIP_APPLICATION_MESSAGE } from "@/lib/membership-application-rules";

export const Route = createFileRoute("/join")({
  staticData: { sitemap: true },
  validateSearch: (search: Record<string, unknown>): { tier?: string; who?: RegistrationMode } => {
    const tier = typeof search["tier"] === "string" ? search["tier"] : undefined;
    const who = parseRegistrationMode(search["who"]);
    return { ...(tier ? { tier } : {}), ...(who ? { who } : {}) };
  },
  head: () => pageSeo({
    path: "/join",
    title: "Join BNAK | Small Business Membership Registration",
    description: "Compare BNAK membership packages, including Startup Plus, and register online. Complete KYC and pay with M-Pesa. EAC business registration support is also available.",
    image: "market",
  }),
  component: JoinRoute,
});

type Values = {
  firstName: string; secondName: string; phone: string; email: string; country: string; gender: string; ageGroup: string; idType: string; idNumber: string; idFrontPath: string; idBackPath: string;
  businessName: string; businessType: string; premises: string; county: string; constituency: string; ward: string; estate: string;
  interests: string[]; membershipType: string; assistedPackagePending: boolean;
  registeredBusinessName: string; registrationNumber: string; certificatePath: string; farmingType: string; turnoverRange: string; coordinatorArea: string; coordinatorRole: string;
  referralInput: string;
};

const EMPTY: Values = {
  referralInput: "",
  firstName: "", secondName: "", phone: "", email: "", country: "Kenya", gender: "", ageGroup: "", idType: "", idNumber: "", idFrontPath: "", idBackPath: "",
  businessName: "", businessType: "", premises: "", county: "", constituency: "", ward: "", estate: "",
  interests: [], membershipType: "micro", assistedPackagePending: true, registeredBusinessName: "", registrationNumber: "", certificatePath: "", farmingType: "", turnoverRange: "", coordinatorArea: "", coordinatorRole: "",
};

const field = "w-full rounded-xl border bg-background px-4 py-3.5 text-base outline-none focus:border-primary focus:ring-2 focus:ring-ring/40";
const chip = (on: boolean) =>
  `h-auto whitespace-normal rounded-xl border px-3 py-3 text-left text-sm transition-colors ${on ? "border-primary bg-primary font-semibold text-primary-foreground" : "bg-card hover:bg-secondary/60"}`;

const STEPS = [
  { title: "About You", Icon: User },
  { title: "Your Business", Icon: Briefcase },
  { title: "Review & Pay", Icon: Package },
];

const ASSISTED_STEPS = [
  { title: "Applicant details", Icon: User },
  { title: "Business details", Icon: Briefcase },
  { title: "Package", Icon: Package },
  { title: "Review & Pay", Icon: Check },
];

function createMathQuestion() {
  const first = 1 + Math.floor(Math.random() * 9);
  const second = 1 + Math.floor(Math.random() * 9);
  if (Math.random() < 0.5) {
    return { prompt: `What is ${first} + ${second}?`, answer: first + second };
  }
  const larger = Math.max(first, second);
  const smaller = Math.min(first, second);
  return { prompt: `What is ${larger} − ${smaller}?`, answer: larger - smaller };
}

function Err({ msg }: { msg?: string | undefined }) {
  return msg ? <p className="mt-1.5 text-sm font-medium text-destructive">{msg}</p> : null;
}

function IdUpload({ label, hint, value, onDone, required = true }: { label: string; hint: string; value: string; onDone: (path: string) => void; required?: boolean }) {
  const [busy, setBusy] = useState(false);
  const [preview, setPreview] = useState<{ url: string; name: string; image: boolean } | null>(null);
  async function pick(file: File | undefined) {
    if (!file) return;
    const okType = file.type.startsWith("image/") || file.type === "application/pdf";
    if (!okType) {
      toast.error("Choose a photo or PDF");
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      toast.error("File is too large (max 10 MB)");
      return;
    }
    setBusy(true);
    const ext = file.name.split(".").pop()?.toLowerCase() || "jpg";
    const { data: account } = await supabase.auth.getUser();
    if (!account.user) { setBusy(false); toast.error("Sign in before adding your ID"); return; }
    const path = `${account.user.id}/${crypto.randomUUID()}.${ext}`;
    const { error } = await supabase.storage.from("kyc-docs").upload(path, file, { contentType: file.type });
    setBusy(false);
    if (error) {
      toast.error("Upload failed, try again");
      return;
    }
    setPreview({ url: URL.createObjectURL(file), name: file.name, image: file.type.startsWith("image/") });
    onDone(path);
  }
  const opts = [
    { label: "Take Photo", Icon: Camera, accept: "image/*", capture: true },
    { label: "Gallery", Icon: ImageIcon, accept: "image/*", capture: false },
    { label: "Choose File", Icon: FileUp, accept: "image/*,application/pdf", capture: false },
  ];
  return (
    <div className={`rounded-2xl border-2 p-4 ${value ? "border-primary bg-secondary/60" : "border-dashed"}`}>
      <div className="flex items-center justify-between gap-2">
        <span className="font-semibold">{label} {required ? <span className="text-accent">*</span> : <span className="text-muted-foreground">(optional)</span>}</span>
        {value ? <span className="inline-flex items-center gap-1 text-xs font-semibold text-primary"><Check className="h-4 w-4" /> Added</span> : null}
      </div>
      <p className="mt-0.5 text-xs text-muted-foreground">{hint}</p>
      {busy ? (
        <div className="mt-3 flex h-32 items-center justify-center rounded-xl bg-muted"><Loader2 className="h-6 w-6 animate-spin text-primary" /></div>
      ) : preview && value ? (
        preview.image ? (
          <img src={preview.url} alt={`${label} preview`} className="mt-3 max-h-56 w-full rounded-xl bg-muted object-contain" />
        ) : (
          <div className="mt-3 flex items-center gap-2 rounded-xl bg-muted p-4 text-sm"><FileUp className="h-5 w-5 text-primary" /> {preview.name}</div>
        )
      ) : null}
      <div className="mt-3 grid grid-cols-3 gap-2">
        {opts.map(({ label: l, Icon, accept, capture }) => (
          <label key={l} className="flex cursor-pointer flex-col items-center gap-1 rounded-xl border bg-card px-2 py-3 text-center text-xs font-semibold text-primary active:scale-95">
            <Icon className="h-5 w-5" />
            {value && l === "Take Photo" ? "Retake" : value ? "Replace" : l}
            <input
              type="file"
              accept={accept}
              {...(capture ? { capture: "environment" as const } : {})}
              className="sr-only"
              onChange={(e) => {
                void pick(e.target.files?.[0]);
                e.target.value = "";
              }}
            />
          </label>
        ))}
      </div>
    </div>
  );
}

function JoinRoute() {
  const who = Route.useSearch({ select: (search) => search.who ?? "self" });
  return <Join key={who} who={who} />;
}

const GUEST_CHECKOUT_KEY = "bnak-guest-membership-checkout";
type GuestCheckout = { applicationId: string; token: string; discountCode?: string; payment?: MpesaPaymentSession };

function saveGuestCheckout(checkout: GuestCheckout) {
  try { sessionStorage.setItem(GUEST_CHECKOUT_KEY, JSON.stringify(checkout)); } catch { /* Checkout can continue in this tab. */ }
}

function Join({ who }: { who: RegistrationMode }) {
  const { user, loading } = useAccount();
  const search = Route.useSearch();
  const navigate = useNavigate({ from: "/join" });
  const send = useServerFn(submitMembership);
  const startPayment = useServerFn(startMembershipMpesaPayment);
  const startGuestPayment = useServerFn(startGuestMembershipPayment);
  const loadRemoteDraft = useServerFn(getKenyaKycDraft);
  const saveRemoteDraft = useServerFn(saveKenyaKycDraft);
  const clearRemoteDraft = useServerFn(clearKenyaKycDraft);
  const sendAssisted = useServerFn(submitAssistedMembership);
  const sendGuest = useServerFn(submitGuestMembership);
  const loadGuestCheckout = useServerFn(getGuestMembershipCheckout);
  const loadAssistedDraft = useServerFn(getAssistedKycDraft);
  const saveAssistedDraft = useServerFn(saveAssistedKycDraft);
  const clearAssistedDraft = useServerFn(clearAssistedKycDraft);
  const start = JOIN_MEMBERSHIP_TIERS.find((t) => t.id === search.tier)?.id ?? "micro";
  const [choosing, setChoosing] = useState(search.who !== "other" && (!search.tier || start !== search.tier));
  const [eac, setEac] = useState(false);
  const [eacCountry, setEacCountry] = useState<string>(EAC_COUNTRIES[0]);
  /** The signed-in helper tracks KYC for the person being registered. */
  const assisted = who === "other";
  const guest = assisted && !user;
  const guestToken = useRef("");
  const [guestPaid, setGuestPaid] = useState(false);
  const membershipUserId = user?.id;
  const draftOwner = user ? (assisted ? `${user.id}:other` : user.id) : "";
  const [v, setV] = useState<Values>({ ...EMPTY, membershipType: start });
  const fullName = [v.firstName.trim(), v.secondName.trim()].filter(Boolean).join(" ");
  const [step, setStep] = useState(0);
  const [mathQuestion, setMathQuestion] = useState<ReturnType<typeof createMathQuestion> | null>(null);
  const [mathAnswer, setMathAnswer] = useState("");
  useStepHistory(step, setStep, "bnakJoinStep");
  const [errors, setErrors] = useState<FieldErrors>({});
  const validationFocus = useRef<string | null>(null);
  const guestTier = user ? undefined : search.tier;
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<string | null>(null);
  const [paymentSession, setPaymentSession] = useState<MpesaPaymentSession | null>(null);
  const [paymentNotice, setPaymentNotice] = useState("");
  const [applicationId, setApplicationId] = useState("");
  const [saveStatus, setSaveStatus] = useState<"saving" | "saved" | "restored" | "offline" | "idle">("saved");
  const [freshValues, setFreshValues] = useState<Values | null>(null);
  const [savedKenya, setSavedKenya] = useState<KenyaDraft | null>(null);
  const [draftChoicePending, setDraftChoicePending] = useState(false);
  const [savedEac, setSavedEac] = useState<EacDraft | null>(null);
  const [existingMembership, setExistingMembership] = useState<"checking" | "none" | "exists" | "error">("checking");
  const restored = useRef(false);
  const activeDraftOwner = useRef(draftOwner);
  const draftRef = useRef<KenyaDraft | null>(null);
  const saveTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const savingDraft = useRef(false);
  useEffect(() => {
    setSavedEac(user ? loadDraft("eac", user.id) : null);
  }, [user?.id]);
  useEffect(() => {
    let current = true;
    if (!membershipUserId || assisted) {
      setExistingMembership("none");
      return () => { current = false; };
    }
    setExistingMembership("checking");
    void supabase.from("membership_applications").select("id").eq("user_id", membershipUserId).limit(1).maybeSingle()
      .then(({ data, error }) => {
        if (!current) return;
        if (error) {
          console.error("Existing membership application lookup failed", error.message);
          setExistingMembership("error");
          return;
        }
        setExistingMembership(data ? "exists" : "none");
      });
    return () => { current = false; };
  }, [membershipUserId, assisted]);
  useEffect(() => {
    let current = true;
    restored.current = false;
    if (activeDraftOwner.current !== draftOwner) {
      activeDraftOwner.current = draftOwner;
      draftRef.current = null;
      if (saveTimer.current) clearTimeout(saveTimer.current);
    }
    setMathQuestion(null);
    setMathAnswer("");
    const savedPackage = assisted ? null : sessionStorage.getItem("bnak-membership-category");
    const fromLink = search.tier === start;
    if (fromLink && !assisted) sessionStorage.setItem("bnak-membership-category", start);
    const selected = !fromLink && JOIN_MEMBERSHIP_TIERS.some((t) => t.id === savedPackage) ? savedPackage ?? start : start;
    const initialValues: Values = { ...EMPTY, membershipType: selected };
    setDone(null); setErrors({}); setPaymentSession(null); setPaymentNotice("");
    setGuestPaid(false);
    guestToken.current = assisted && !user ? crypto.randomUUID() : "";

    async function restore() {
      if (assisted && !user) {
        try {
          const saved = sessionStorage.getItem(GUEST_CHECKOUT_KEY);
          const checkout = saved ? JSON.parse(saved) as GuestCheckout : null;
          const application = checkout && await loadGuestCheckout({ data: { applicationId: checkout.applicationId, token: checkout.token } });
          if (!current) return;
          if (application && checkout) {
            guestToken.current = checkout.token;
            const [firstName = "", ...names] = application.full_name.trim().split(/\s+/);
            setV({ ...initialValues, firstName, secondName: names.join(" "), phone: application.phone, membershipType: application.membership_type });
            setApplicationId(application.id);
            setDiscountCode(checkout.discountCode ?? "");
            setPaymentSession(checkout.payment ?? null);
            setGuestPaid(application.payment_status === "recorded");
            setDone(application.bnak_member_number ?? application.id.slice(0, 8).toUpperCase());
            setChoosing(false);
            return;
          }
          if (checkout) sessionStorage.removeItem(GUEST_CHECKOUT_KEY);
        } catch {
          if (!current) return;
        }
      }
      const local = user ? loadDraft("kenya", draftOwner) : null;
      let remote: KenyaDraft | null = null;
      if (user) {
        try {
          const saved = await (assisted ? loadAssistedDraft() : loadRemoteDraft());
          if (saved) remote = {
            kind: "kenya",
            applicationId: saved.applicationId,
            tier: saved.tier,
            step: saved.step,
            values: saved.values,
            savedAt: saved.savedAt,
          };
        } catch {
          if (current) setSaveStatus("offline");
        }
      }
      if (!current) return;
      setMathQuestion(createMathQuestion());
      const draft = newestKenyaDraft(local, remote);
      const validDraft = draft && getMembershipTier(draft.tier) ? draft : null;
      if (user && validDraft) {
        setFreshValues(null);
        const { fullName: legacyName, ...draftValues } = validDraft.values;
        const [firstName = "", ...remainingNames] = typeof legacyName === "string" ? legacyName.trim().split(/\s+/) : [];
        if (!assisted || typeof draftValues["referralInput"] !== "string") delete draftValues["referralInput"];
        delete draftValues["referredByMember"];
        const savedPackagePending = draftValues["assistedPackagePending"];
        setV({
          ...initialValues,
          ...(draftValues as Partial<Values>),
          firstName: typeof draftValues["firstName"] === "string" ? draftValues["firstName"] : firstName,
          secondName: typeof draftValues["secondName"] === "string" ? draftValues["secondName"] : remainingNames.join(" "),
          membershipType: validDraft.tier,
          assistedPackagePending: typeof savedPackagePending === "boolean" ? savedPackagePending : validDraft.step < 2,
          country: "Kenya",
        });
        setStep(validDraft.step);
        setApplicationId(validDraft.applicationId ?? crypto.randomUUID());
        setChoosing(false);
        setSaveStatus("restored");
      } else {
        setFreshValues(initialValues);
        setV(initialValues);
        setStep(0);
        setApplicationId(crypto.randomUUID());
        setChoosing(!assisted && !fromLink);
        setSaveStatus("idle");
      }
      setSavedKenya(validDraft);
      setDraftChoicePending(!!validDraft);
      restored.current = true;
    }
    void restore();
    return () => { current = false; };
  }, [user?.id, assisted, guestTier]);
  useEffect(() => {
    const id = validationFocus.current;
    validationFocus.current = null;
    if (id) document.getElementById(id)?.focus();
  }, [errors, step]);
  useEffect(() => {
    if (!user || !applicationId || choosing || done || draftChoicePending || v === freshValues || !restored.current) return;
    const snapshot: KenyaDraft = { kind: "kenya", applicationId, tier: v.membershipType, step, values: { ...v }, savedAt: Date.now(), pendingSync: true };
    draftRef.current = snapshot;
    saveDraft(draftOwner, snapshot);
    setSaveStatus("saving");
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => void flushDraft(), 500);
    return () => { if (saveTimer.current) clearTimeout(saveTimer.current); };
  }, [user?.id, applicationId, v, step, choosing, done, who, draftChoicePending, freshValues]);
  useEffect(() => {
    const flush = () => { if (document.visibilityState === "hidden") void flushDraft(); };
    document.addEventListener("visibilitychange", flush);
    return () => document.removeEventListener("visibilitychange", flush);
  }, [draftOwner, applicationId, saveAssistedDraft, saveRemoteDraft]);

  async function flushDraft() {
    if (!draftRef.current || activeDraftOwner.current !== draftOwner) return;
    const snapshot = draftRef.current;
    if (savingDraft.current) {
      if (saveTimer.current) clearTimeout(saveTimer.current);
      saveTimer.current = setTimeout(() => void flushDraft(), 300);
      return;
    }
    savingDraft.current = true;
    try {
      const result = await (assisted ? saveAssistedDraft : saveRemoteDraft)({ data: {
        applicationId: snapshot.applicationId ?? applicationId,
        tier: snapshot.tier,
        step: snapshot.step,
        values: snapshot.values,
      } });
      if (!result.ok) throw new Error("Draft save unavailable");
      if (draftRef.current === snapshot) {
        snapshot.pendingSync = false;
        snapshot.savedAt = result.savedAt;
        saveDraft(draftOwner, snapshot);
        setSaveStatus("saved");
      }
    } catch {
      if (draftRef.current === snapshot) setSaveStatus("offline");
    } finally {
      savingDraft.current = false;
      if (activeDraftOwner.current === draftOwner && draftRef.current && draftRef.current !== snapshot) {
        if (saveTimer.current) clearTimeout(saveTimer.current);
        saveTimer.current = setTimeout(() => void flushDraft(), 100);
      }
    }
  }

  function saveStep(nextStep: number, values = v) {
    if (!user || !applicationId || (values === freshValues && nextStep <= step) || !restored.current) return;
    draftRef.current = { kind: "kenya", applicationId, tier: values.membershipType, step: nextStep, values: { ...values }, savedAt: Date.now(), pendingSync: true };
    saveDraft(draftOwner, draftRef.current);
    if (saveTimer.current) clearTimeout(saveTimer.current);
    void flushDraft();
  }

  async function finishPaidMembership() {
    if (guest) {
      setGuestPaid(true);
      return;
    }
    if (user) {
      clearDraft("kenya", draftOwner);
      draftRef.current = null;
      restored.current = false;
      try { await (assisted ? clearAssistedDraft() : clearRemoteDraft()); } catch { /* active membership remains saved */ }
    }
    await navigate({ to: "/member/welcome", search: assisted && applicationId ? { application: applicationId } : {} });
  }

  async function discardRegistration() {
    if (busy) return;
    setBusy(true);
    restored.current = false;
    const previousDraft = draftRef.current;
    draftRef.current = null;
    if (saveTimer.current) clearTimeout(saveTimer.current);
    // Wait for an in-flight autosave before deleting, so it cannot recreate the old draft.
    while (savingDraft.current) await new Promise((resolve) => setTimeout(resolve, 50));
    if (user) {
      try {
        const result = await (assisted ? clearAssistedDraft() : clearRemoteDraft());
        if (!result.ok) throw new Error("Draft deletion failed");
      } catch {
        restored.current = true;
        draftRef.current = previousDraft;
        setBusy(false);
        toast.error("Your saved draft could not be discarded. Please try again.");
        return;
      }
      clearDraft("kenya", draftOwner);
    }
    if (!assisted) sessionStorage.removeItem("bnak-membership-category");
    try { await navigate({ to: "/", replace: true }); }
    finally { setBusy(false); }
  }

  function continueSaved() {
    setDraftChoicePending(false);
    setChoosing(false);
  }

  const set = <K extends keyof Values>(k: K, val: Values[K]) => {
    setV((x) => ({ ...x, [k]: val }));
    setErrors((e) => ({ ...e, [k]: "" }));
  };

  function chooseWho(next: RegistrationMode) {
    if (who === next) return;
    void navigate({ search: { ...(search.tier ? { tier: search.tier } : {}), who: next }, replace: true });
  }

  function validateAbout() {
    const result = validateWith(assisted ? assistedAboutSchema : stepAboutSchema, { ...v, fullName });
    const nameErrors: FieldErrors = {};
    if (!v.firstName.trim()) nameErrors["firstName"] = "Enter the first name";
    if (!v.secondName.trim()) nameErrors["secondName"] = "Enter the second name";
    if (Object.keys(nameErrors).length === 0) return result;
    return { ok: false, errors: { ...nameErrors, ...result.errors, fullName: "" } };
  }

  function showValidationErrors(nextErrors: FieldErrors) {
    validationFocus.current = Object.keys(nextErrors).find((key) => nextErrors[key]) ?? null;
    if (validationFocus.current === "fullName") validationFocus.current = "secondName";
    setErrors(nextErrors);
  }

  function next() {
    const r = step === 0 ? validateAbout() : validateWith(stepBusinessSchema, v);
    const registration = step === 1 ? validateWith(assisted ? businessKycSchema : businessRegistrationSchema, v) : { ok: true, errors: {} };
    let emailError: string | undefined;
    if (step === 0 && r.ok) {
      const matchesAccount = v.email.trim().toLowerCase() === user?.email?.toLowerCase();
      if (assisted && matchesAccount) emailError = "Enter the email address of the person you are registering.";
      if (!assisted && !matchesAccount) emailError = "Enter the verified email address for your account.";
    }
    if (!r.ok || !registration.ok || emailError) {
      showValidationErrors({ ...r.errors, ...registration.errors, ...(emailError ? { email: emailError } : {}) });
      toast.error("Please complete the highlighted fields");
      return;
    }
    setErrors({});
    const nextValues = assisted && step === 1 ? { ...v, assistedPackagePending: true } : v;
    setV(nextValues);
    setStep(step + 1);
    saveStep(step + 1, nextValues);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function confirmAssistedPackage() {
    const registration = validateWith(businessRegistrationSchema, v);
    if (!registration.ok) {
      showValidationErrors(registration.errors);
      return;
    }
    const nextValues = { ...v, assistedPackagePending: false };
    setV(nextValues);
    saveStep(2, nextValues);
    setErrors({});
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  const [paying, setPaying] = useState(false);
  const [discountCode, setDiscountCode] = useState("");
  async function payWith(phone: string): Promise<MpesaPaymentSession | string> {
    if (!applicationId) return "Your application is not saved yet.";
    const data = { applicationId, phone, ...(v.membershipType === "micro" ? { discountCode } : {}) };
    const payment = guest
      ? await startGuestPayment({ data: { ...data, token: guestToken.current } })
      : await startPayment({ data });
    if (payment.ok) {
      if (guest) saveGuestCheckout({ applicationId, token: guestToken.current, discountCode, payment: payment.session });
      setPaymentNotice(payment.message);
      return payment.session;
    }
    return payment.message;
  }
  async function startFirstPayment(phone: string) {
    if (paying) return;
    setPaying(true); setPaymentNotice("");
    try {
      const result = await payWith(phone);
      if (typeof result === "string") setPaymentNotice(result); else setPaymentSession(result);
    } catch { setPaymentNotice("Your application is saved, but the M-Pesa prompt could not be started. No payment has been confirmed."); }
    finally { setPaying(false); }
  }

  async function submit() {
    if (busy || (assisted && v.assistedPackagePending)) return;
    const answer = mathAnswer.trim();
    if (!mathQuestion || !/^[0-9]+$/.test(answer) || Number(answer) !== mathQuestion.answer) {
      setErrors((current) => ({ ...current, mathAnswer: answer ? "Please enter the correct answer." : "Enter an answer to continue." }));
      document.getElementById("join-math-answer")?.focus();
      toast.error(answer ? "Check the math answer before continuing." : "Answer the math question before continuing.");
      return;
    }
    const about = validateAbout();
    const local = validateMembership({ ...v, fullName }, assisted);
    if (!about.ok || !local.ok) {
      showValidationErrors({ ...about.errors, ...local.errors });
      const invalidStep = !about.ok ? 0
        : !validateWith(stepBusinessSchema, v).ok || !validateWith(assisted ? businessKycSchema : businessRegistrationSchema, v).ok ? 1 : 2;
      if (assisted && invalidStep === 2 && !validateWith(businessRegistrationSchema, v).ok) set("assistedPackagePending", true);
      setStep(invalidStep);
      saveStep(invalidStep);
      toast.error("Please check your details");
      return;
    }
    setBusy(true);
    const submissionId = applicationId || crypto.randomUUID();
    if (!applicationId) setApplicationId(submissionId);
    try {
      const { assistedPackagePending: _assistedPackagePending, ...details } = v;
      const application = { ...details, fullName, submissionId };
      const res = guest
        ? await sendGuest({ data: { application, token: guestToken.current } })
        : await (assisted ? sendAssisted : send)({ data: application as unknown as MembershipInput });
      if (res.ok) {
        if (res.id === "ignored") {
          setErrors({ form: "Your application was not saved. Please try again." });
          return;
        }
        if (res.membershipType && res.membershipType !== v.membershipType) {
          const submittedTier = getMembershipTier(res.membershipType)?.name ?? res.membershipType;
          setErrors({ form: `An application was already submitted for ${submittedTier}. Contact BNAK to change its package before paying.` });
          return;
        }
        setApplicationId(res.id);
        if (guest) saveGuestCheckout({ applicationId: res.id, token: guestToken.current, discountCode });
        setDone(res.memberNumber ?? res.id.slice(0, 8).toUpperCase());
      } else {
        showValidationErrors(res.errors);
        if (res.errors["email"]) {
          setStep(0);
          saveStep(0);
        }
        toast.error("We could not save your registration");
      }
    } catch { setErrors({ form: "We could not save your application. Please try again." }); }
    finally { setBusy(false); }
  }

  const tier = getMembershipTier(v.membershipType);
  const discount = tier?.id === "micro" ? membershipDiscount(discountCode, tier.id, false) : 0;
  const checkoutPrice = discount && tier ? `KSh ${tier.amount - discount}` : tier?.price ?? "";
  const discountField = tier?.id === "micro" ? <MembershipDiscountField code={discountCode} discount={discount} disabled={busy || paying} onChange={setDiscountCode} /> : null;
  const feeLabel = tier?.id === "startup" ? "Annual membership fee" : FEE_LABEL;

  function choosePackage(id: string) {
    const selectedTier = getMembershipTier(id);
    if (!selectedTier) return;
    if (!user) {
      setV({ ...EMPTY, membershipType: id });
      setChoosing(false);
      void navigate({ to: "/join", search: { who: "self", tier: id } });
      window.scrollTo({ top: 0 });
      return;
    }
    const values = { ...v, membershipType: id };
    const registration = step === 2 ? validateWith(businessRegistrationSchema, values) : null;
    const nextStep = registration && !registration.ok ? 1 : step;
    if (!assisted) sessionStorage.setItem("bnak-membership-category", id);
    setV(values);
    setStep(nextStep);
    setErrors(registration?.errors ?? {});
    setDraftChoicePending(false);
    setChoosing(false);
    saveStep(nextStep, values);
    void navigate({ search: { tier: id, ...(who === "other" ? { who: "other" as const } : {}) }, replace: true });
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  if (loading || ((user || guest) && !applicationId) || (user && !assisted && existingMembership === "checking")) return <div className="flex justify-center py-16"><Loader2 className="animate-spin text-primary" aria-label="Loading registration" /></div>;
  if (user && !assisted && existingMembership === "error") return <section className="mx-auto grid max-w-xl gap-4 px-5 py-12 text-center">
    <h1 className="font-display text-2xl font-bold text-primary">We couldn’t check your membership</h1>
    <p role="alert" className="text-muted-foreground">To avoid creating a duplicate membership, open your account to review your application or try again later.</p>
    <Button asChild><Link to="/member">Open my BNAK account</Link></Button>
  </section>;
  if (user && !assisted && !eac && existingMembership === "exists") return <section className="mx-auto grid max-w-xl gap-4 px-5 py-12 text-center">
    <h1 className="font-display text-2xl font-bold text-primary">You already have a membership application</h1>
    <p className="text-muted-foreground">{EXISTING_MEMBERSHIP_APPLICATION_MESSAGE} Upgrade options appear once your membership is active.</p>
    <Button asChild><Link to="/member">Manage my membership</Link></Button>
    <Button asChild variant="outline"><Link to="/member/eac">Register for separate EAC support</Link></Button>
    <Button asChild variant="ghost"><Link to="/join" search={{ who: "other" }}>Register someone else</Link></Button>
  </section>;
  const displayedStep = assisted && step === 2 && !v.assistedPackagePending ? 3 : step;
  if (draftChoicePending && !choosing && savedKenya) return <SavedRegistrationChoice
    packageName={getMembershipTier(savedKenya.tier)?.name ?? savedKenya.tier} step={displayedStep} totalSteps={assisted ? ASSISTED_STEPS.length : STEPS.length} busy={busy}
    onContinue={continueSaved} onDiscard={discardRegistration} {...(!assisted ? { onSwitch: () => setChoosing(true) } : {})}
  />;
  if (choosing) return <>
    <PageHeader eyebrow="Join BNAK" title="Choose your membership" intro="Tap the package that fits your business to start your account and KYC registration." />
    {savedKenya || savedEac ? <div className="mx-auto mt-6 grid max-w-3xl gap-2 px-5" aria-label="Saved registrations">
      {savedKenya ? <Button size="lg" onClick={continueSaved} className="h-auto min-h-14 justify-between whitespace-normal rounded-xl px-4 py-3 text-left"><span><span className="block font-semibold">Continue your saved registration</span><span className="block text-xs font-normal opacity-80">Kenya · {getMembershipTier(savedKenya.tier)?.name ?? "Package"} · step {savedKenya.step + 1} of 3</span></span><ChevronRight /></Button> : null}
      {savedEac ? <Button asChild size="lg" variant={savedKenya ? "outline" : "default"} className="h-auto min-h-14 justify-between whitespace-normal rounded-xl px-4 py-3 text-left"><Link to="/member/eac" search={{ ...(savedEac.package ? { package: savedEac.package as never } : {}), ...(savedEac.country ? { country: savedEac.country } : {}) }}><span><span className="block font-semibold">Continue your saved EAC registration</span><span className="block text-xs font-normal opacity-80">{savedEac.country || "EAC"} · {EAC_PACKAGES.find((p) => p.id === savedEac.package)?.name ?? "Package"} · step {savedEac.step + 1} of 3</span></span><ChevronRight /></Link></Button> : null}
    </div> : null}
    <div className="mx-auto mt-6 max-w-3xl px-5">
      <fieldset className="rounded-2xl border bg-card p-4 shadow-sm">
        <legend className="px-1 text-sm font-semibold">Who are you registering?</legend>
        <div className="grid grid-cols-1 gap-3 min-[420px]:grid-cols-2" role="group" aria-label="Who are you registering?">
          <Button size="lg" variant={who === "self" ? "default" : "outline"} aria-pressed={who === "self"} onClick={() => chooseWho("self")} className="h-auto min-h-24 justify-start whitespace-normal rounded-xl px-3 py-3 text-left sm:px-4">
            <span className="flex items-center gap-2 sm:gap-3"><span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg sm:h-9 sm:w-9 ${who === "self" ? "bg-primary-foreground/15" : "bg-secondary"}`}><User className="h-4 w-4" /></span><span><span className="block text-[13px] font-semibold leading-5 sm:text-sm">Myself</span><span className={`mt-0.5 block text-xs font-normal leading-4 ${who === "self" ? "text-primary-foreground/80" : "text-muted-foreground"}`}>I am the applicant</span></span></span>
          </Button>
          <Button size="lg" variant={who === "other" ? "default" : "outline"} aria-pressed={who === "other"} onClick={() => chooseWho("other")} className="h-auto min-h-24 justify-start whitespace-normal rounded-xl px-3 py-3 text-left sm:px-4">
            <span className="flex items-center gap-2 sm:gap-3"><span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg sm:h-9 sm:w-9 ${who === "other" ? "bg-primary-foreground/15" : "bg-secondary"}`}><UserPlus className="h-4 w-4" /></span><span><span className="block text-[13px] font-semibold leading-5 sm:text-sm">Someone else</span><span className={`mt-0.5 block text-xs font-normal leading-4 ${who === "other" ? "text-primary-foreground/80" : "text-muted-foreground"}`}>Help another person</span></span></span>
          </Button>
        </div>
        {who === "other" ? <p className="mt-3 border-t pt-3 text-xs leading-5 text-muted-foreground">Enter the applicant’s details and pay as a guest, or sign in to track the application in your account.</p> : null}
      </fieldset>
    </div>
    <div className="mx-auto mt-4 max-w-3xl px-5"><p className="mb-2 text-sm font-semibold">{assisted ? "Applicant’s country" : "Where are you from?"}</p><div className="grid grid-cols-2 gap-2" role="group" aria-label="Country of registration"><Button size="lg" variant={eac ? "outline" : "default"} aria-pressed={!eac} onClick={() => setEac(false)}>Kenya</Button><Button size="lg" variant={eac ? "default" : "outline"} aria-pressed={eac} onClick={() => setEac(true)}>Other EAC Country</Button></div></div>
    {eac ? <section className="mx-auto max-w-3xl px-5 py-8">
      <p className="mb-4 text-sm text-muted-foreground">EAC support packages for businesses from other EAC countries trading in Kenya. BNAK provides documentation/registration assistance only and does not guarantee government document issuance.</p>
      <label className="mb-4 block text-sm font-semibold">Click to select your country <span className="font-normal text-muted-foreground">(tap the box below)</span><select aria-label="Click to select your country" className="mt-1.5 h-12 w-full rounded-xl border bg-background px-4 text-base" value={eacCountry} onChange={(e) => setEacCountry(e.target.value)}>{EAC_COUNTRIES.map((c) => <option key={c}>{c}</option>)}</select></label>
      <div className="grid gap-3 sm:grid-cols-2">
        {EAC_PACKAGES.map((p) => {
          const card = <>
            <span className="flex w-full flex-wrap items-start justify-between gap-2 font-display text-xl font-bold text-primary"><span>{p.name}</span><span className="text-accent">KSh {p.amount.toLocaleString("en-KE")}</span></span>
            <span className="mt-1 text-xs font-semibold uppercase tracking-wide text-brand-green">Country: {eacCountry}</span>
            <span className="mt-2 text-sm font-normal text-muted-foreground">{p.description}</span>
            <span className="mt-3 grid gap-1 text-sm font-normal">{p.perks.map((perk) => <span key={perk}>✓ {perk}</span>)}</span>
            <span className="mt-auto inline-flex items-center gap-1 pt-4 text-sm font-semibold text-primary">{who === "other" ? "Tap to create their account" : "Tap to select"} <ChevronRight /></span>
          </>;
          const cardLabel = `${who === "other" ? "Create an account for" : "Select"} ${p.name}, KSh ${p.amount.toLocaleString("en-KE")}, ${eacCountry}`;
          return <Button key={p.id} asChild variant="outline" className="h-auto min-h-56 flex-col items-start whitespace-normal rounded-2xl border-2 bg-card p-5 text-left transition-[transform,background-color,border-color] duration-150 hover:border-primary/50 active:scale-[0.985] active:border-primary active:bg-secondary focus-visible:ring-2 focus-visible:ring-primary">
            {who === "other"
              ? <Link to="/auth" search={{ assist: "1", eac: p.id, eacCountry: eacCountry }} aria-label={cardLabel}>{card}</Link>
              : !user
                ? <Link to="/auth" search={{ who: "self", eac: p.id, eacCountry: eacCountry }} aria-label={cardLabel}>{card}</Link>
                : <Link to="/member/eac" search={{ package: p.id, country: eacCountry }} aria-label={cardLabel}>{card}</Link>}
          </Button>;
        })}
      </div>
    </section> : <section className="mx-auto max-w-3xl px-5 py-8">
      <div className="grid gap-3 sm:grid-cols-2">
        {JOIN_MEMBERSHIP_TIERS.map((t) => {
          const selected = (user ? v.membershipType : search.tier) === t.id;
          return (
            <Button
              key={t.id}
              type="button"
              variant="outline"
              aria-pressed={selected}
              aria-label={`Select ${t.name}, ${t.price}`}
              onClick={() => choosePackage(t.id)}
              className={`h-auto min-h-56 flex-col items-start whitespace-normal rounded-2xl border-2 p-5 text-left transition-[transform,background-color,border-color] duration-150 active:scale-[0.985] active:border-primary active:bg-secondary focus-visible:ring-2 focus-visible:ring-primary ${selected ? "border-primary bg-secondary" : "bg-card hover:border-primary/50"}`}
            >
              <span className="flex w-full flex-wrap items-start justify-between gap-2 font-display text-xl font-bold text-primary">
                <span>{t.name}</span><span className="text-accent">{t.price}</span>
              </span>
              <span className="mt-2 text-sm font-normal text-muted-foreground">{t.note}</span>
              <span className="mt-3 grid gap-1 text-sm font-normal">{t.perks.map((perk) => <span key={perk}>✓ {perk}</span>)}</span>
              <span className="mt-auto inline-flex items-center gap-1 pt-4 text-sm font-semibold text-primary">Tap to select <ChevronRight /></span>
            </Button>
          );
        })}
        {PARTNERSHIP_FEES.map((f) => <Button key={f.id} asChild variant="outline" className="h-auto min-h-56 flex-col items-start whitespace-normal rounded-2xl border-2 bg-card p-5 text-left transition-[transform,background-color,border-color] duration-150 hover:border-primary/50 active:scale-[0.985] active:border-primary active:bg-secondary focus-visible:ring-2 focus-visible:ring-primary">
          <Link to="/partners" search={{ tier: f.id }} hash="register" aria-label={`Select ${f.name}, ${f.price}`}>
            <span className="flex w-full flex-wrap items-start justify-between gap-2 font-display text-xl font-bold text-primary"><span>{f.name}</span><span className="text-accent">{f.price}</span></span>
            <ul className="mt-3 list-disc space-y-1 pl-5 text-sm font-normal">
              {f.perks.map((perk) => <li key={perk}>{perk}</li>)}
            </ul>
            <span className="mt-auto inline-flex items-center gap-1 pt-4 text-sm font-semibold text-primary">Tap to select <ChevronRight /></span>
          </Link>
        </Button>)}
      </div>
    </section>}
  </>;
  if (!user && !guest) return <>
    <PageHeader eyebrow="Join BNAK" title="Start with your own account" intro="Continue with Google or email to complete your membership registration." />
    <section className="mx-auto grid max-w-lg gap-4 px-5 py-10">
      <div className="flex items-center gap-3 rounded-xl border border-primary/30 bg-secondary p-4" aria-live="polite">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground"><Check className="h-5 w-5" /></span>
        <div><p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Selected package</p><p className="font-display text-xl font-bold text-primary">{tier?.name} · {tier?.price}</p></div>
      </div>
      <GoogleSignInButton destination={googleRegistrationTarget({ who: "self", tier: v.membershipType })} signUp />
      <Button asChild className="h-12"><Link to="/auth" search={{ who: "self", tier: v.membershipType }}>Create my account with email</Link></Button>
      <Button asChild variant="link"><Link to="/auth" search={{ tier: v.membershipType }}>Already have an account? Sign in</Link></Button>
      <Button asChild variant="outline"><Link to="/join" search={{ who: "self" }} replace>Change package</Link></Button>
    </section>
  </>;

  if (done) {
    return (
      <div className="mx-auto max-w-xl px-5 py-16 text-center">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-primary text-primary-foreground">
          <Check className="h-8 w-8" />
        </div>
        <h1 className="mt-5 font-display text-3xl font-extrabold text-primary">{assisted ? `KYC saved for ${fullName}` : `Asante, ${v.firstName.trim()}! Your KYC is saved.`}</h1>
        <p className="mt-3 text-muted-foreground">{assisted ? "After M-Pesa verifies the payment, BNAK will activate their membership." : "Complete M-Pesa payment to activate your membership and receive your permanent member number."}{assisted && v.email.trim() ? " The applicant will receive a link to set their password." : null}</p>
        <p className="mt-4 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Application reference</p>
        <p className="mt-1 font-mono text-2xl font-bold text-accent">{done}</p>
        <p className="mt-6 rounded-xl bg-secondary p-4 text-sm">
          {tier?.name} package · {checkoutPrice}
          <br />
          <span className="text-muted-foreground">{feeLabel}. Your membership activates once your M-Pesa payment is verified.</span>
        </p>
        {guestPaid ? <p className="mt-4 font-semibold" role="status">M-Pesa payment confirmed. Keep the application reference above for your records.</p> : paymentSession ? <MpesaPaymentStatusPanel session={paymentSession} purpose="membership" reference={done} phone={v.phone} onRetry={payWith} onPaid={() => void finishPaidMembership()} /> : <>
          {discountField && <div className="mt-4">{discountField}</div>}
          <MpesaPhoneChoice registeredPhone={v.phone} busy={paying} disabled={discount === null} label={`Pay ${checkoutPrice} with M-Pesa`} onPay={(phone) => void startFirstPayment(phone)} />
        </>}
        {paymentNotice ? <p role={paymentSession ? "status" : "alert"} className={`mt-3 text-sm ${paymentSession ? "text-muted-foreground" : "text-destructive"}`}>{paymentNotice}</p> : null}
      </div>
    );
  }

  const selectingAssistedPackage = assisted && step === 2 && v.assistedPackagePending;
  const steps = assisted ? ASSISTED_STEPS : STEPS;
  const packageFields = <>
    {v.membershipType === "coordinator" ? <>
      <div><label htmlFor="coordinatorArea" className="mb-1.5 block font-semibold">Area you cover <span className="text-accent">*</span></label><input id="coordinatorArea" className={field} placeholder="e.g. Gikomba market, Kibra ward" value={v.coordinatorArea} onChange={(e) => set("coordinatorArea", e.target.value)} /><Err msg={errors["coordinatorArea"]} /></div>
      <div><label htmlFor="coordinatorRole" className="mb-1.5 block font-semibold">Your role <span className="text-accent">*</span></label>
        <div className="mb-2 flex flex-wrap gap-2" role="group" aria-label="Common coordinator roles">
          {["Association representative", "Business activation agent", "Market chairperson", "Group leader"].map((t) => <Button key={t} type="button" size="sm" variant={v.coordinatorRole === t ? "default" : "outline"} aria-pressed={v.coordinatorRole === t} onClick={() => set("coordinatorRole", t)}>{t}</Button>)}
        </div>
        <input id="coordinatorRole" className={field} placeholder="Or type your role" value={v.coordinatorRole} onChange={(e) => set("coordinatorRole", e.target.value)} /><Err msg={errors["coordinatorRole"]} /></div>
    </> : null}
    {v.membershipType === "farmers" ? <div>
      <label htmlFor="farmingType" className="mb-1.5 block font-semibold">Type of farming *</label>
      <div className="mb-2 flex flex-wrap gap-2" role="group" aria-label="Common farming types">
        {["Crops", "Dairy", "Poultry", "Livestock", "Horticulture", "Fish farming", "Beekeeping", "Mixed farming"].map((t) => <Button key={t} type="button" size="sm" variant={v.farmingType === t ? "default" : "outline"} aria-pressed={v.farmingType === t} onClick={() => set("farmingType", t)}>{t}</Button>)}
      </div>
      <input id="farmingType" className={field} placeholder="Or type it, e.g. Avocado and dairy" value={v.farmingType} onChange={(e) => set("farmingType", e.target.value)} /><Err msg={errors["farmingType"]} />
    </div> : null}
  </>;

  return (
    <>
      <PageHeader eyebrow={assisted ? "Register someone else" : "Join BNAK"} title={assisted ? "Applicant registration" : "Register in 3 simple steps"} intro={assisted ? "Enter the applicant’s personal and business details. Fields marked * are required." : "Takes about 3 minutes. Have your ID ready. Fields marked * are required."} />
      <div className="mx-auto max-w-2xl px-5 py-10">
        {assisted ? <div className="mb-5 flex items-start gap-3 border-b pb-4 text-sm"><Check className="mt-0.5 h-5 w-5 shrink-0 text-primary" /><div><p className="font-semibold">{guest ? "Registering as a guest" : "Registering as"}</p>{user?.email && <p className="break-all text-muted-foreground">{user.email}</p>}<p className="mt-1 text-xs text-muted-foreground">Enter the applicant’s details below. Their account is created after verified payment.</p></div></div> : null}
        {!assisted ? <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-primary/30 bg-secondary p-4" aria-live="polite">
          <div className="flex items-center gap-3"><span className="flex h-9 w-9 items-center justify-center rounded-full bg-primary text-primary-foreground"><Check className="h-5 w-5" /></span><div><p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Selected package</p><p className="font-semibold text-primary">{tier?.name} · {tier?.price}</p></div></div>
          <Button variant="link" onClick={() => setChoosing(true)}>Change Package</Button>
        </div> : null}
        {saveStatus !== "idle" && <p role="status" aria-live="polite" className="mb-3 text-right text-xs font-medium text-muted-foreground">
          {saveStatus === "saving" ? "Saving your KYC…" : saveStatus === "restored" ? "Saved KYC restored — continue where you stopped." : saveStatus === "offline" ? "Saved on this device; account sync will retry." : "KYC saved to your account"}
        </p>}
        <div className="mb-3 h-2 overflow-hidden rounded-full bg-secondary">
          <div className="h-full rounded-full bg-accent transition-all" style={{ width: `${((displayedStep + 1) / steps.length) * 100}%` }} />
        </div>
        <ol aria-label="Registration progress" className={`mb-8 grid gap-2 ${assisted ? "grid-cols-4" : "grid-cols-3"}`}>
          {steps.map(({ title, Icon }, i) => (
            <li key={title} aria-current={i === displayedStep ? "step" : undefined} className={`flex flex-col items-center gap-1.5 rounded-xl p-2 text-center text-xs font-semibold ${i === displayedStep ? "text-primary" : i < displayedStep ? "text-primary/70" : "text-muted-foreground"}`}>
              <span className={`flex h-10 w-10 items-center justify-center rounded-full ${i <= displayedStep ? "bg-primary text-primary-foreground" : "bg-secondary"}`}>
                {i < displayedStep ? <Check className="h-5 w-5" /> : <Icon className="h-5 w-5" />}
              </span>
              {i + 1}. {title}
            </li>
          ))}
        </ol>

        <div className="rounded-2xl border bg-card p-5 md:p-8">
          {step === 0 ? (
            <div className="grid gap-5">
              <div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label htmlFor="firstName" className="mb-1.5 block font-semibold">First name <span className="text-accent">*</span></label>
                    <input id="firstName" className={field} value={v.firstName} onChange={(e) => set("firstName", e.target.value)} autoComplete="off" required maxLength={100} aria-invalid={Boolean(errors["firstName"])} />
                    <Err msg={errors["firstName"]} />
                  </div>
                  <div>
                    <label htmlFor="secondName" className="mb-1.5 block font-semibold">Second name <span className="text-accent">*</span></label>
                    <input id="secondName" className={field} value={v.secondName} onChange={(e) => set("secondName", e.target.value)} autoComplete="off" required maxLength={100} aria-invalid={Boolean(errors["secondName"] || errors["fullName"])} />
                    <Err msg={errors["secondName"] || errors["fullName"]} />
                  </div>
                </div>
              </div>
              <div>
                <label htmlFor="phone" className="mb-1.5 block font-semibold">{assisted ? "Applicant’s phone number" : "Phone number"} <span className="text-accent">*</span></label>
                <input id="phone" type="tel" inputMode="tel" className={field} value={v.phone} onChange={(e) => set("phone", e.target.value)} placeholder="0712 345 678" autoComplete="off" />
                <Err msg={errors["phone"]} />
              </div>
              <div>
                <label htmlFor="email" className="mb-1.5 block font-semibold">{assisted ? "Applicant email (optional)" : "Account email"} {!assisted && <span className="text-accent">*</span>}</label>
                <input id="email" type="email" required={!assisted} className={field} value={v.email} onChange={(e) => set("email", e.target.value)} autoComplete="off" />
                <p className="mt-1.5 text-xs text-muted-foreground">{assisted ? "If provided, the applicant will receive a password setup link after payment." : "Enter the verified email address for your account."}</p>
                <Err msg={errors["email"]} />
              </div>
              <div>
                <label htmlFor="country" className="mb-1.5 block font-semibold">Country</label>
                <input id="country" className={`${field} bg-secondary`} value="Kenya" readOnly aria-readonly="true" />
                <p className="mt-1.5 text-xs text-muted-foreground">Already selected. You do not need to choose your country again.</p>
                <Err msg={errors["country"]} />
              </div>
              <fieldset id="gender" tabIndex={-1}>
                <legend className="mb-2 font-semibold">Sex <span className="text-accent">*</span></legend>
                <div className="grid grid-cols-2 gap-2">
                  {GENDER_OPTIONS.map((g) => (
                    <Button key={g} type="button" variant="outline" aria-pressed={v.gender === g} className={chip(v.gender === g)} onClick={() => set("gender", g)}>{g}</Button>
                  ))}
                </div>
                <Err msg={errors["gender"]} />
              </fieldset>
              <fieldset id="ageGroup" tabIndex={-1}>
                <legend className="mb-2 font-semibold">Age bracket <span className="text-accent">*</span></legend>
                <div className="grid grid-cols-3 gap-2">
                  {AGE_OPTIONS.map((a) => (
                    <Button key={a} type="button" variant="outline" aria-pressed={v.ageGroup === a} className={chip(v.ageGroup === a)} onClick={() => set("ageGroup", a)}>{a}</Button>
                  ))}
                </div>
                <Err msg={errors["ageGroup"]} />
              </fieldset>
              <fieldset id="idType" tabIndex={-1}>
                <legend className="mb-2 font-semibold">ID type <span className="text-accent">*</span></legend>
                <div className="grid grid-cols-3 gap-2">
                  {ID_TYPES.map((t) => (
                    <Button key={t} type="button" variant="outline" aria-pressed={v.idType === t} className={chip(v.idType === t)} onClick={() => set("idType", t)}>{t}</Button>
                  ))}
                </div>
                <Err msg={errors["idType"]} />
              </fieldset>
              {v.idType ? (
                <div>
                  <label htmlFor="idNumber" className="mb-1.5 block font-semibold">{v.idType} number <span className="text-accent">*</span></label>
                  <input id="idNumber" type="text" inputMode={v.idType === "Passport" ? "text" : "numeric"} required maxLength={v.idType === "National ID" ? 9 : 40} className={field} value={v.idNumber} onChange={(e) => set("idNumber", e.target.value)} autoComplete="off" aria-invalid={Boolean(errors["idNumber"])} />
                  <Err msg={errors["idNumber"]} />
                </div>
              ) : null}
            </div>
          ) : null}

          {step === 1 ? (
            <div className="grid gap-5">
              <div>
                <label htmlFor="businessName" className="mb-1.5 block font-semibold">Business name <span className="text-accent">*</span></label>
                <input id="businessName" className={field} value={v.businessName} onChange={(e) => set("businessName", e.target.value)} required maxLength={120} aria-invalid={Boolean(errors["businessName"])} />
                <Err msg={errors["businessName"]} />
              </div>
              <div><label htmlFor="registeredBusinessName" className="mb-1.5 block font-semibold">Registered business name <span className="font-normal text-muted-foreground">(optional)</span></label><input id="registeredBusinessName" className={field} value={v.registeredBusinessName} onChange={(e) => set("registeredBusinessName", e.target.value)} /><Err msg={errors["registeredBusinessName"]} /></div>
              <div><label htmlFor="registrationNumber" className="mb-1.5 block font-semibold">Business registration number <span className="font-normal text-muted-foreground">(optional)</span></label><input id="registrationNumber" className={field} value={v.registrationNumber} onChange={(e) => set("registrationNumber", e.target.value)} /><Err msg={errors["registrationNumber"]} /></div>
              {!assisted ? packageFields : null}
              <fieldset>
                <legend className="mb-2 font-semibold">Monthly business turnover range <span className="text-accent">*</span></legend>
                <div className="grid grid-cols-2 gap-2">
                  {TURNOVER_RANGES.map((r) => <Button key={r} type="button" variant="outline" aria-pressed={v.turnoverRange === r} className={chip(v.turnoverRange === r)} onClick={() => set("turnoverRange", r)}>{r}</Button>)}
                </div>
                <Err msg={errors["turnoverRange"]} />
              </fieldset>
              <fieldset>
                <legend className="mb-2 font-semibold">Business category <span className="text-accent">*</span></legend>
                <div className="grid grid-cols-2 gap-2">
                  {BUSINESS_CATEGORIES.map((c) => (
                    <Button key={c.name} type="button" variant="outline" aria-pressed={v.businessType === c.name} className={`${chip(v.businessType === c.name)} flex-col items-start gap-0`} onClick={() => set("businessType", c.name)}>
                      <span className="block font-semibold">{c.name}</span>
                      <span className={`block text-xs ${v.businessType === c.name ? "text-primary-foreground/80" : "text-muted-foreground"}`}>{c.eg}</span>
                    </Button>
                  ))}
                </div>
                <Err msg={errors["businessType"]} />
              </fieldset>
              <fieldset>
                <legend className="mb-2 font-semibold">Where do you work? <span className="text-accent">*</span></legend>
                <div className="grid grid-cols-3 gap-2">
                  {PREMISES.map((p) => (
                    <Button key={p} type="button" variant="outline" aria-pressed={v.premises === p} className={chip(v.premises === p)} onClick={() => set("premises", p)}>{p}</Button>
                  ))}
                </div>
                <Err msg={errors["premises"]} />
              </fieldset>
              <div>
                <label htmlFor="county" className="mb-1.5 block font-semibold">County <span className="text-accent">*</span></label>
                <select id="county" className={field} value={v.county} onChange={(e) => set("county", e.target.value)}>
                  <option value="">Choose county</option>
                  {COUNTIES.map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
                <Err msg={errors["county"]} />
              </div>
              {([["constituency", "Constituency"], ["ward", "Ward"], ["estate", "Estate / Village / Market"]] as const).map(([k, l]) => (
                <div key={k}>
                  <label htmlFor={k} className="mb-1.5 block font-semibold">{l} {k === "estate" ? <span className="font-normal text-muted-foreground">(optional)</span> : <span className="text-accent">*</span>}</label>
                  <input id={k} className={field} value={v[k]} onChange={(e) => set(k, e.target.value)} />
                  <Err msg={errors[k]} />
                </div>
              ))}
              <fieldset>
                <legend className="mb-2 font-semibold">What are you interested in? <span className="font-normal text-muted-foreground">(tap all that apply)</span></legend>
                <div className="flex flex-wrap gap-2">
                  {INTERESTS.map((i) => {
                    const on = v.interests.includes(i);
                    return (
                      <Button key={i} type="button" variant="outline" aria-pressed={on} className={`h-auto whitespace-normal rounded-full border px-4 py-2 text-sm ${on ? "border-primary bg-primary text-primary-foreground" : "bg-card"}`}
                        onClick={() => set("interests", on ? v.interests.filter((x) => x !== i) : [...v.interests, i])}>
                        {i}
                      </Button>
                    );
                  })}
                </div>
              </fieldset>
            </div>
          ) : null}

          {selectingAssistedPackage ? (
            <div className="grid gap-4">
              <div>
                <label htmlFor="applicant-package" className="mb-1.5 block font-semibold">Applicant package</label>
                <select id="applicant-package" className={field} value={v.membershipType} onChange={(event) => { set("membershipType", event.target.value); setErrors({}); }}>
                  {!JOIN_MEMBERSHIP_TIERS.some((item) => item.id === v.membershipType) && tier ? <option value={tier.id}>{tier.name} - {tier.price}</option> : null}
                  {JOIN_MEMBERSHIP_TIERS.map((item) => <option key={item.id} value={item.id}>{item.name} - {item.price}</option>)}
                </select>
              </div>
              {packageFields}
            </div>
          ) : null}

          {step === 2 && !selectingAssistedPackage ? (
            <div className="grid gap-3">
              {ALL_MEMBERSHIP_TIERS.filter((t) => t.id === v.membershipType).map((t) => (
                <div key={t.id} className="rounded-2xl border-2 border-primary bg-secondary p-5">
                  <span className="flex items-center justify-between gap-3">
                    <span className="font-display text-lg font-bold text-primary">{t.name}</span>
                    <span className="font-display text-xl font-extrabold text-accent">{t.price}</span>
                  </span>
                  <span className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground">
                    {t.perks.map((p) => <span key={p}>✓ {p}</span>)}
                  </span>
                </div>
              ))}
              {assisted ? <Button type="button" variant="outline" onClick={() => set("assistedPackagePending", true)}>Change package</Button> : null}
              {mathQuestion ? (
                <fieldset className="grid gap-2 border-t pt-4">
                  <legend className="font-semibold">Math Verification</legend>
                  <label htmlFor="join-math-answer" className="text-sm font-semibold">{mathQuestion.prompt}</label>
                  <input
                    id="join-math-answer"
                    className="min-h-11 w-full rounded-lg border bg-background px-3 py-2"
                    inputMode="numeric"
                    autoComplete="off"
                    required
                    value={mathAnswer}
                    onChange={(event) => {
                      setMathAnswer(event.target.value);
                      setErrors((current) => ({ ...current, mathAnswer: "" }));
                    }}
                    aria-invalid={Boolean(errors["mathAnswer"])}
                    aria-describedby={errors["mathAnswer"] ? "join-math-error" : undefined}
                  />
                  {errors["mathAnswer"] ? <p id="join-math-error" role="alert" className="text-sm text-destructive">{errors["mathAnswer"]}</p> : null}
                </fieldset>
              ) : null}
              <div className="rounded-xl border bg-card p-4 text-sm">
                <strong>{assisted ? "Review applicant details" : "Review your details"}</strong>
                <p className="mt-1 text-muted-foreground">{fullName} · Kenya{v.gender ? " · " + v.gender : ""}{v.ageGroup ? " · " + v.ageGroup : ""}<br />{v.businessName || v.businessType} · {v.county} County</p>
                {assisted ? <p className="mt-2 break-words text-muted-foreground">{v.email.trim() && <>{v.email}<br /></>}{v.phone} · {v.idType}: {v.idNumber}<br />{[v.constituency, v.ward, v.estate.trim()].filter(Boolean).join(" · ")}</p> : null}
              </div>
              {discountField}
              {assisted && <div className="rounded-xl border bg-card p-4 text-sm">
                <label htmlFor="referralInput" className="block font-semibold">Referrer’s BNAK member number (optional)</label>
                <input id="referralInput" className={field} value={v.referralInput} maxLength={40} placeholder="BNAK-M000123"
                  onChange={(event) => set("referralInput", event.target.value)} autoCapitalize="characters" spellCheck={false}
                  aria-invalid={Boolean(errors["referralInput"])} aria-describedby="assisted-referral-help" />
                <p id="assisted-referral-help" className="mt-1 text-muted-foreground">The referring member earns a 20% commission after payment is verified.</p>
                <Err msg={errors["referralInput"]} />
              </div>}
              <p className="mt-2 rounded-xl bg-secondary p-4 text-sm">
                <span className="font-semibold">{feeLabel} · {checkoutPrice}</span>
                <br />
                <span className="text-muted-foreground">Save your application, then choose the phone number where you want to receive the M-Pesa prompt.</span>
              </p>
              {errors["form"] ? <p className="text-sm text-destructive">{errors["form"]}</p> : null}
            </div>
          ) : null}

          <div className="mt-6 flex justify-end">
            <DiscardRegistrationButton variant="ghost" size="sm" disabled={busy} onDiscard={discardRegistration} className="text-muted-foreground" />
          </div>
          <div className="mt-2 flex gap-3">
            {step > 0 ? (
              <Button type="button" variant="outline" onClick={() => {
                if (assisted && step === 2 && !selectingAssistedPackage) { set("assistedPackagePending", true); return; }
                setStep(step - 1); saveStep(step - 1);
              }} className="h-auto shrink-0 rounded-full px-4 py-4 font-semibold">
                <ChevronLeft className="h-5 w-5" /> Back
              </Button>
            ) : null}
            {step < 2 ? (
              <Button type="button" variant="accent" onClick={next} className="h-auto min-w-0 flex-1 whitespace-normal rounded-full px-4 py-4 text-base font-bold">
                {step === 0 ? (assisted ? "Continue to Business Details" : "Continue to Your Business") : assisted ? "Continue to Package" : "Continue to Review & Pay"} <ChevronRight className="h-5 w-5" />
              </Button>
            ) : selectingAssistedPackage ? (
              <Button type="button" variant="accent" onClick={confirmAssistedPackage} className="h-auto flex-1 rounded-full px-4 py-4 font-bold">Continue to Review <ChevronRight /></Button>
            ) : (
              <Button type="button" variant="accent" onClick={() => void submit()} disabled={busy || !mathQuestion || discount === null} className="h-auto min-w-0 flex-1 whitespace-normal rounded-full px-4 py-4 text-base font-bold">
                {busy ? <Loader2 className="h-5 w-5 animate-spin" /> : <Check className="h-5 w-5" />}
                {busy ? "Saving application…" : mathQuestion ? "Save & choose M-Pesa number" : "Loading verification…"}
              </Button>
            )}
          </div>
        </div>

        <details className="mt-6 rounded-2xl border bg-card p-5">
          <summary className="flex cursor-pointer items-center gap-2 font-semibold text-primary"><HelpCircle className="h-5 w-5" /> Need help?</summary>
          <ul className="mt-3 grid gap-2 text-sm text-muted-foreground">
            <li>• Enter the number printed on your National ID, Alien ID or passport.</li>
            <li>• Not from Kenya? Go back and choose “Other EAC Country”.</li>
          </ul>
          <a href={`https://wa.me/254${SITE.whatsapp.replace(/\D/g, "").replace(/^0/, "")}`} target="_blank" rel="noreferrer" className="mt-4 inline-flex items-center gap-2 rounded-full bg-primary px-5 py-3 text-sm font-semibold text-primary-foreground">
            <MessageCircle className="h-4 w-4" /> Chat with us on WhatsApp
          </a>
        </details>
      </div>
    </>
  );
}
