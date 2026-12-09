import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { createClient } from "@supabase/supabase-js";
import { useServerFn } from "@tanstack/react-start";
import { GoogleSignInButton } from "@/components/google-sign-in-button";
import { googleRegistrationTarget } from "@/lib/google-auth-return";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { ArrowRight, Loader2, Mail } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAccount } from "@/components/account-context";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/site-parts";
import { accountPasswordSchema, accountPhone, accountSchema, FOREIGN_SIGNUP_IDENTITY_KEY, FOREIGN_SIGNUP_ID_TYPES, foreignSignupContactSchema, kenyanSignupContactSchema, KENYAN_SIGNUP_IDENTITY_KEY, validateForeignSignupIdentity, validateKenyanSignupIdentity } from "@/lib/account-rules";
import {
  accountModeForRegistration,
  parseRegistrationMode,
  type RegistrationMode,
} from "@/lib/registration-mode";
import { normalizePhone } from "@/lib/form-rules";
import { PasswordInput } from "@/components/password-input";
import { getMembershipTier } from "@/lib/site-data";
import { EAC_COUNTRIES, EAC_PACKAGES } from "@/lib/eac-rules";
import { getMembershipWelcome } from "@/lib/registration.functions";
import { checkDuplicateAccount } from "@/lib/account-duplicates.functions";

export const Route = createFileRoute("/auth")({
  staticData: { sitemap: false },
  validateSearch: (search: Record<string, unknown>): { tier?: string; who?: RegistrationMode; eac?: string; eacCountry?: string; assist?: "1"; partner?: "county" | "national"; kazi?: "1" } => {
    const partner = search["partner"] === "county" || search["partner"] === "national" ? search["partner"] : undefined;
    const kazi = search["kazi"] === "1" || search["kazi"] === 1 ? "1" as const : undefined;
    const tier = typeof search["tier"] === "string" ? search["tier"] : undefined;
    const who = parseRegistrationMode(search["who"]);
    const eac = typeof search["eac"] === "string" ? search["eac"] : undefined;
    const eacCountry = typeof search["eacCountry"] === "string" ? search["eacCountry"] : undefined;
    const assist = search["assist"] === "1" || search["assist"] === 1 ? "1" as const : undefined;
    return { ...(tier ? { tier } : {}), ...(who ? { who } : {}), ...(eac ? { eac } : {}), ...(eacCountry ? { eacCountry } : {}), ...(assist ? { assist } : {}), ...(partner ? { partner } : {}), ...(kazi ? { kazi } : {}) };
  },
  head: () => ({ meta: [
    { title: "Your BNAK account — create an account or sign in" },
    { name: "description", content: "Create your own BNAK account, confirm your email and securely save your membership application." },
    { property: "og:title", content: "Your BNAK account" },
    { property: "og:description", content: "Separate accounts and secure sign-in for BNAK membership applications." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  component: Account,
});

const inputClass = "mt-1.5 w-full rounded-xl border bg-background px-4 py-3 text-base focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary";
const emptySignupIdentity = { idNumber: "", firstName: "", middleName: "", lastName: "", birthYear: "", country: "", idType: "Passport" };
const duplicateEmailMessage = "An account with this email already exists. Please sign in or reset your password.";

function createSignupClient() {
  return createClient(import.meta.env["VITE_SUPABASE_URL"], import.meta.env["VITE_SUPABASE_PUBLISHABLE_KEY"], {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
}

function Account() {
  const { user, loading } = useAccount();
  const navigate = useNavigate();
  const loadMembershipWelcome = useServerFn(getMembershipWelcome);
  const checkDuplicate = useServerFn(checkDuplicateAccount);
  const { tier, who, eac, eacCountry, assist, partner, kazi } = Route.useSearch();
  const queryClient = useQueryClient();
  const assisting = assist === "1" || who === "other";
  const membershipPackage = tier ? getMembershipTier(tier) : undefined;
  const [accountMode, setMode] = useState<"signin" | "create" | "verify" | "forgot">(accountModeForRegistration(who));
  const mode = assisting ? "signin" : accountMode;
  const guidedSignup = !assisting && !partner && !kazi;
  // true  = email/phone verification codes required before the account is created
  // false = instant signup (no verification), with a duplicate check on ID number and email
  const signupCodesEnabled = import.meta.env["VITE_SIGNUP_VERIFICATION_CODES"] === "true";
  const [signupStep, setSignupStep] = useState(0);
  const [registrationType, setRegistrationType] = useState<"resident" | "foreigner" | null>(eac ? "foreigner" : null);
  const foreigner = registrationType === "foreigner";
  const hasRegistrationTarget = Boolean(tier || eac || partner || kazi || who || assisting || foreigner);
  const [identity, setIdentity] = useState({ ...emptySignupIdentity, country: eacCountry ?? "" });
  const signupClient = useRef<ReturnType<typeof createSignupClient> | null>(null);
  const [codeRequested, setCodeRequested] = useState(false);
  const [phoneRecoveryVerified, setPhoneRecoveryVerified] = useState(false);
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [values, setValues] = useState({ fullName: "", phone: "", email: "", password: "", confirmPassword: "" });
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  function changeMode(next: typeof mode) {
    setMode(next); setError(""); setNotice(""); setCode("");
    setSignupStep(0);
    setRegistrationType(eac ? "foreigner" : null);
    setIdentity({ ...emptySignupIdentity, country: eacCountry ?? "" });
    setCodeRequested(false);
    setPhoneRecoveryVerified(false);
    setAcceptedTerms(false);
    signupClient.current = null;
    setValues((previous) => ({ ...previous, password: "", confirmPassword: "" }));
  }

  async function goToRegistration() {
    if (kazi) { await navigate({ to: "/kazi" }); return; }
    if (partner) { await navigate({ to: "/partners", search: { tier: partner }, hash: "register" }); return; }
    const selectedEac = EAC_PACKAGES.find((item) => item.id === eac);
    if (selectedEac) {
      const selectedCountry = identity.country || eacCountry;
      const country = selectedCountry && (EAC_COUNTRIES as readonly string[]).includes(selectedCountry) ? selectedCountry : undefined;
      await navigate({ to: "/member/eac", search: { package: selectedEac.id, ...(country ? { country } : {}) } });
      return;
    }
    if (foreigner) {
      await navigate({ to: "/member/eac", search: { country: identity.country } });
      return;
    }
    await navigate({ to: "/join", search: { ...(tier ? { tier } : {}), ...(assisting ? { who: "other" as const } : {}) } });
  }

  async function continueAfterSignIn() {
    if (!hasRegistrationTarget) return;
    if (tier && !assisting && !eac && !partner && !kazi) {
      const membership = await loadMembershipWelcome({ data: {} });
      if (membership.found) {
        await navigate({ to: "/member", replace: true });
        return;
      }
    }
    await goToRegistration();
  }

  useEffect(() => {
    if (user && !assisting && !hasRegistrationTarget) void navigate({ to: "/member", replace: true });
  }, [user, assisting, hasRegistrationTarget, navigate]);

  function emailReturnUrl() {
    const url = new URL("/auth", window.location.origin);
    if (tier) url.searchParams.set("tier", tier);
    if (who) url.searchParams.set("who", who);
    if (eac) url.searchParams.set("eac", eac);
    if (eacCountry) url.searchParams.set("eacCountry", eacCountry);
    if (assist) url.searchParams.set("assist", "1");
    if (partner) url.searchParams.set("partner", partner);
    if (kazi) url.searchParams.set("kazi", "1");
    return url.toString();
  }

  async function signOut() {
    setBusy(true);
    try {
      await queryClient.cancelQueries(); queryClient.clear();
      const { error: signOutError } = await supabase.auth.signOut();
      if (signOutError) throw signOutError;
      changeMode("signin");
      await navigate({ to: "/auth", replace: true });
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Sign-out failed. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  const validateSignupIdentity = foreigner ? validateForeignSignupIdentity : validateKenyanSignupIdentity;

  async function assertNoDuplicate(fields: { idNumber?: string | undefined; email?: string | undefined }) {
    const { field } = await checkDuplicate({ data: fields });
    if (field === "id") {
      throw new Error("An account with this ID number already exists. Please sign in or reset your password.");
    }
    if (field === "email") throw new Error(duplicateEmailMessage);
  }

  async function signUp(client: ReturnType<typeof createSignupClient>, credentials: Parameters<typeof client.auth.signUp>[0], idNumber?: string) {
    const { data, error } = await client.auth.signUp(credentials);
    const email = "email" in credentials ? credentials.email : undefined;
    if (email && (
      error?.code === "user_already_exists" || error?.code === "email_exists" ||
      /already (?:been )?registered/i.test(error?.message ?? "") || data.user?.identities?.length === 0
    )) {
      throw new Error(duplicateEmailMessage);
    }
    if (error) {
      if (error.code === "unexpected_failure" || error.status === 500) {
        await assertNoDuplicate({ idNumber, email });
      }
      throw error;
    }
    return data;
  }

  async function finishSignup(session: { access_token: string; refresh_token: string }) {
    const { error: signInError } = await supabase.auth.setSession({ access_token: session.access_token, refresh_token: session.refresh_token });
    if (signInError) throw signInError;
    if (guidedSignup) {
      try {
        const age = new Date().getFullYear() - Number(identity.birthYear);
        sessionStorage.setItem(foreigner ? FOREIGN_SIGNUP_IDENTITY_KEY : KENYAN_SIGNUP_IDENTITY_KEY, JSON.stringify({
          email: values.email.toLowerCase(), phone: accountPhone(values.phone), idNumber: identity.idNumber.trim(), age,
          ...(foreigner ? { country: identity.country, idType: identity.idType } : {}),
        }));
      } catch { /* The member can enter the details again during KYC. */ }
    }
    await goToRegistration();
  }

  // Instant signup: no verification code. Used when signupCodesEnabled is false.
  async function createAccountWithoutCode() {
    const email = values.email.trim().toLowerCase();
    if (!email) throw new Error("Enter your email address.");
    const idNumber = guidedSignup ? identity.idNumber.trim() : undefined;
    await assertNoDuplicate({ idNumber, email });
    const data = await signUp(createSignupClient(), {
      email,
      password: values.password,
      options: { data: {
        full_name: values.fullName, phone: normalizePhone(values.phone), verification_email: email,
        ...(idNumber ? { bnak_signup_id_number: idNumber } : {}),
      } },
    }, idNumber);
    if (!data.session) {
      throw new Error("Email confirmation is still turned on in the backend. Turn it off to allow instant signup.");
    }
    await finishSignup(data.session);
  }

  async function submitGuidedSignup() {
    if (!registrationType) return;
    if (signupStep === 0) {
      const parsed = validateSignupIdentity(identity);
      if (!parsed.success) throw new Error(parsed.error.issues[0]?.message);
      await assertNoDuplicate({ idNumber: identity.idNumber.trim() });
      setValues((previous) => ({ ...previous, fullName: parsed.data.fullName }));
      setSignupStep(1);
      return;
    }

    if (signupStep === 1) {
      const contact = (foreigner ? foreignSignupContactSchema : kenyanSignupContactSchema).safeParse({ ...values, email: values.email.trim() });
      if (!contact.success) throw new Error(contact.error.issues[0]?.message);
      const { email, phone } = contact.data;
      if (!signupCodesEnabled) {
        if (!email) throw new Error("Enter your email address.");
        await assertNoDuplicate({ idNumber: identity.idNumber.trim(), email });
        setValues((previous) => ({ ...previous, email, phone }));
        setSignupStep(2);
        return;
      }
      const verifiedPhone = accountPhone(phone);
      if (!email && !verifiedPhone) throw new Error("Enter a mobile number with its country code to receive a text message.");
      const client = signupClient.current ?? (signupClient.current = createSignupClient());
      if (!codeRequested) {
        const idNumber = identity.idNumber.trim();
        await assertNoDuplicate({ idNumber, email: email || undefined });
        const credentials = {
          password: crypto.randomUUID(),
          options: { data: { full_name: values.fullName, phone: normalizePhone(phone), bnak_signup_id_number: idNumber, ...(email ? { verification_email: email } : {}) } },
        };
        try {
          const data = await signUp(client, verifiedPhone && !email
            ? { ...credentials, phone: verifiedPhone }
            : { ...credentials, email }, idNumber);
          if (data.session) throw new Error("Contact verification is unavailable. Contact BNAK support.");
        } catch (error) {
          if (!email && error && typeof error === "object" && "code" in error &&
            (error.code === "phone_provider_disabled" || error.code === "sms_send_failed")) {
            throw new Error("Text message verification is unavailable. Enter an email address to continue or try again later.");
          }
          throw error;
        }
        setValues((previous) => ({ ...previous, email, phone }));
        setCodeRequested(true);
        setNotice(email ? "Enter the 6-digit code sent to your email." : "Enter the 6-digit code sent to your phone.");
        return;
      }
      if (!/^\d{6}$/.test(code)) throw new Error("Enter the 6-digit verification code.");
      const { data, error } = await (verifiedPhone && !email
        ? client.auth.verifyOtp({ phone: verifiedPhone, token: code, type: "sms" })
        : client.auth.verifyOtp({ email, token: code, type: "signup" }));
      if (error) throw error;
      if (!data.session) throw new Error("Contact verification could not be completed. Please try again.");
      setSignupStep(2);
      return;
    }

    if (signupStep === 2) {
      const parsed = accountPasswordSchema.safeParse(values);
      if (!parsed.success) throw new Error(parsed.error.issues[0]?.message);
      setSignupStep(3);
      return;
    }

    // Step 3: accept terms and create the account.
    if (!acceptedTerms) throw new Error("Accept the BNAK terms to complete registration.");
    if (!signupCodesEnabled) {
      await createAccountWithoutCode();
      return;
    }

    const client = signupClient.current;
    if (!client) throw new Error("Your setup session expired. Please start again.");
    const { error: passwordError } = await client.auth.updateUser({ password: values.password });
    if (passwordError) throw passwordError;
    const { data, error: sessionError } = await client.auth.getSession();
    if (sessionError || !data.session) throw new Error("Your setup session expired. Please sign in with your new password.");
    await finishSignup(data.session);
  }

  async function submit(event: FormEvent) {
    event.preventDefault(); setError(""); setNotice(""); setBusy(true);
    try {
      if (mode === "create" && guidedSignup) {
        await submitGuidedSignup();
      } else if (mode === "create") {
        const parsed = accountSchema.safeParse(values);
        if (!parsed.success) throw new Error(parsed.error.issues[0]?.message ?? "Check your details");
        if (!signupCodesEnabled) {
          // A detached signup client never replaces a helper's current session.
          await createAccountWithoutCode();
        } else {
          await assertNoDuplicate({ email: parsed.data.email });
          const signup = await signUp(createSignupClient(), {
            email: parsed.data.email, password: parsed.data.password,
            options: { emailRedirectTo: emailReturnUrl(), data: { full_name: parsed.data.fullName, phone: normalizePhone(parsed.data.phone), verification_email: parsed.data.email } },
          });
          if (signup.session) throw new Error("Email code verification is unavailable. Contact BNAK support.");
          setMode("verify");
          setValues((previous) => ({ ...previous, password: "", confirmPassword: "" }));
          setNotice("Check your email for the 6-digit verification code and enter it below.");
        }
      } else if (mode === "verify") {
        if (!/^\d{6}$/.test(code.trim())) throw new Error("Enter the 6-digit code from your email");
        const { error: verificationError } = await supabase.auth.verifyOtp({ email: values.email, token: code.trim(), type: "signup" });
        if (verificationError) throw verificationError;
        await goToRegistration();
      } else if (mode === "forgot") {
        const phone = accountPhone(values.email);
        if (phone) {
          const client = signupClient.current ?? (signupClient.current = createSignupClient());
          if (!codeRequested) {
            const { error } = await client.auth.signInWithOtp({ phone, options: { shouldCreateUser: false } });
            if (error) throw error;
            setCodeRequested(true);
            setNotice("Enter the verification code sent to your phone.");
          } else if (!phoneRecoveryVerified) {
            if (!/^\d{6}$/.test(code.trim())) throw new Error("Enter the 6-digit verification code.");
            const { data, error } = await client.auth.verifyOtp({ phone, token: code.trim(), type: "sms" });
            if (error) throw error;
            if (!data.session) throw new Error("Phone verification could not be completed.");
            setPhoneRecoveryVerified(true);
          } else {
            const password = accountPasswordSchema.safeParse(values);
            if (!password.success) throw new Error(password.error.issues[0]?.message);
            const { error } = await client.auth.updateUser({ password: password.data.password });
            if (error) throw error;
            changeMode("signin");
            setNotice("Your password has been saved. You can now sign in.");
          }
        } else {
          const { error: resetError } = await supabase.auth.resetPasswordForEmail(values.email.trim(), { redirectTo: `${window.location.origin}/reset-password` });
          if (resetError) throw resetError;
          setNotice("Check your email for a password reset link.");
        }
      } else {
        const phone = accountPhone(values.email);
        const credentials = phone && !assisting ? { phone, password: values.password } : { email: values.email.trim(), password: values.password };
        const { error: signinError } = await supabase.auth.signInWithPassword(credentials);
        if (signinError) throw signinError;
        await continueAfterSignIn();
      }
    } catch (caught) { setError(caught instanceof Error ? caught.message : "Please try again"); }
    finally { setBusy(false); }
  }

  async function resend() {
    if (!signupCodesEnabled) return;
    setBusy(true); setError("");
    try {
      const client = guidedSignup ? signupClient.current : supabase;
      if (!client) throw new Error("Request a new verification code to continue.");
      const phone = guidedSignup && !values.email ? accountPhone(values.phone) : null;
      const { error: resendError } = await (phone ? client.auth.resend({ type: "sms", phone })
        : client.auth.resend({ type: "signup", email: values.email, ...(guidedSignup ? {} : { options: { emailRedirectTo: emailReturnUrl() } }) }));
      if (resendError) throw resendError;
      setNotice(phone ? "Another verification code has been sent to your phone." : "Another confirmation email has been requested. Check your inbox and spam folder.");
    } catch (caught) { setError(caught instanceof Error ? caught.message : "Please try again"); }
    finally { setBusy(false); }
  }

  if (loading) return <div className="flex justify-center py-16"><Loader2 aria-label="Loading account" className="animate-spin text-primary" /></div>;

  if (user && !assisting) return <div className="flex justify-center py-16"><Loader2 aria-label="Opening member account" className="animate-spin text-primary" /></div>;

  const creating = mode === "create";
  const guided = guidedSignup && creating;
  const choosingResidency = guided && !registrationType;
  const identityReady = guided && signupStep === 0 && validateSignupIdentity(identity).success;
  const signupSteps = [{ id: 0, label: "Validate" }, { id: 1, label: "Contact" }, { id: 2, label: "Password" }, { id: 3, label: "Complete" }];
  const showContact = creating && (!guided || signupStep === 1);
  const showPassword = mode === "signin" || (creating && (!guided || signupStep === 2)) || phoneRecoveryVerified;
  const contactLogin = !assisting && (mode === "signin" || mode === "forgot");
  const phoneCode = (guided && !values.email) || (mode === "forgot" && !!accountPhone(values.email));
  const emailOptional = guided && signupCodesEnabled;
  const oldestAdultYear = new Date().getFullYear() - 18;
  return <>
    <PageHeader eyebrow={assisting ? "Register someone else" : "Your account"} title={assisting ? (user ? "Continue to applicant registration" : "Sign in to register someone else") : creating ? "Create your BNAK account" : mode === "verify" ? "Confirm your email" : mode === "forgot" ? "Reset your password" : "Welcome to BNAK"} intro={assisting ? "Use your own account to register the applicant and track their application." : "Your own account keeps your details and ID documents separate."} />
    <section className="mx-auto max-w-lg px-5 py-10">
      {user && assisting ? <div className="grid gap-4">
        <p className="font-semibold">Signed in as {user.email}</p>
        <Button size="lg" onClick={() => void goToRegistration()}>Continue registration <ArrowRight /></Button>
        <Button variant="outline" onClick={() => void signOut()}>Sign out</Button>
      </div> : <>
        {membershipPackage && !foreigner && !assisting && !eac && !partner && !kazi && <div className="mb-5 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-primary/30 bg-secondary p-4 text-sm">
          <div><span className="block text-xs text-muted-foreground">Selected membership</span><strong className="text-primary">{membershipPackage.name}</strong></div>
          <span className="font-bold text-primary">{membershipPackage.price}</span>
        </div>}
        {!assisting && mode !== "verify" && mode !== "forgot" ? <div className="mb-6 grid grid-cols-2 gap-1 rounded-xl bg-secondary p-1">
          <Button variant={mode === "signin" ? "default" : "ghost"} aria-pressed={mode === "signin"} onClick={() => changeMode("signin")} className="h-11">Sign in</Button>
          <Button variant={creating ? "default" : "ghost"} aria-pressed={creating} onClick={() => changeMode("create")} className="h-11">Create account</Button>
        </div> : null}
        {mode === "signin" || (creating && !guided) ? <div className="mb-6 grid gap-4">
          <GoogleSignInButton destination={mode === "signin" && !hasRegistrationTarget ? "/auth" : googleRegistrationTarget({ tier, eac, eacCountry, partner, kazi, who: assisting ? "other" : who })} disabled={busy} signUp={creating} />
          <div className="flex items-center gap-3 text-xs text-muted-foreground"><span className="h-px flex-1 bg-border" />or continue with email<span className="h-px flex-1 bg-border" /></div>
        </div> : null}
        {choosingResidency ? <fieldset className="grid gap-3 rounded-xl border bg-card p-4">
          <legend className="px-1 font-semibold">Choose your registration type</legend>
          <Button type="button" variant="outline" className="h-12 justify-start" onClick={() => setRegistrationType("resident")}>Resident</Button>
          <Button type="button" variant="outline" className="h-12 justify-start" onClick={() => setRegistrationType("foreigner")}>Foreigner</Button>
        </fieldset> : <form onSubmit={(event) => void submit(event)} className="grid gap-4">
          {guided && <div className="mb-2">
            <p className="mb-4 text-right text-sm font-semibold text-primary">{foreigner ? "Foreigner" : "Kenyan Citizen"}</p>
            <ol aria-label="Registration progress" className="grid grid-cols-4 gap-1 border-t text-center text-xs sm:text-sm">
              {signupSteps.map(({ id, label }) => (
                <li key={id} aria-current={id === signupStep ? "step" : undefined} className={id === signupStep ? "font-bold text-primary" : "text-muted-foreground"}>
                  <span aria-hidden="true" className={`mx-auto -mt-2 mb-2 block size-4 rounded-full border-2 ${id <= signupStep ? "border-primary bg-primary" : "border-border bg-card"}`} />
                  {label}
                </li>
              ))}
            </ol>
          </div>}
          {guided && creating && signupStep === 0 && <>
            {foreigner && <>
              <label className="font-semibold">Country of citizenship *<select className={inputClass} required value={identity.country} onChange={(event) => setIdentity({ ...identity, country: event.target.value })}>
                <option value="">Choose your EAC country</option>
                {EAC_COUNTRIES.map((country) => <option key={country}>{country}</option>)}
              </select></label>
              <label className="font-semibold">Identity document *<select className={inputClass} required value={identity.idType} onChange={(event) => setIdentity({ ...identity, idType: event.target.value, idNumber: "" })}>
                {FOREIGN_SIGNUP_ID_TYPES.map((type) => <option key={type}>{type}</option>)}
              </select></label>
            </>}
            <label className="font-semibold">{foreigner && identity.idType === "Passport" ? "Passport number" : "ID number"} *<input className={inputClass} required inputMode={foreigner ? "text" : "numeric"} maxLength={foreigner ? 40 : 9} value={identity.idNumber} onChange={(event) => setIdentity({ ...identity, idNumber: event.target.value })} /></label>
            <fieldset className="grid gap-3">
              <legend className="mb-2 font-semibold">{foreigner ? "Name as shown on your document" : "Name as shown on your ID"}</legend>
              <label className="font-semibold">First name *<input className={inputClass} required autoComplete="given-name" maxLength={100} value={identity.firstName} onChange={(event) => setIdentity({ ...identity, firstName: event.target.value })} /></label>
              <label className="font-semibold">Middle name (optional)<input className={inputClass} autoComplete="additional-name" maxLength={100} value={identity.middleName} onChange={(event) => setIdentity({ ...identity, middleName: event.target.value })} /></label>
              <label className="font-semibold">Last name *<input className={inputClass} required autoComplete="family-name" maxLength={100} value={identity.lastName} onChange={(event) => setIdentity({ ...identity, lastName: event.target.value })} /></label>
            </fieldset>
            <label className="font-semibold">Year of birth *<select className={inputClass} required autoComplete="bday-year" value={identity.birthYear} onChange={(event) => setIdentity({ ...identity, birthYear: event.target.value })}>
              <option value="">Select year of birth</option>
              {Array.from({ length: 103 }, (_, index) => oldestAdultYear - index).map((year) => <option key={year} value={year}>{year}</option>)}
            </select></label>
          </>}
          {showContact ? <>
            {!guided && <label className="font-semibold">Full name *<input className={inputClass} required autoComplete="name" value={values.fullName} onChange={(event) => setValues({ ...values, fullName: event.target.value })} /></label>}
            <label className="font-semibold">Phone number *<input className={inputClass} type="tel" required autoComplete="tel" readOnly={guided && codeRequested} value={values.phone} onChange={(event) => setValues({ ...values, phone: event.target.value })} /></label>
          </> : null}
          {(!guided || showContact) && <label className="font-semibold">{contactLogin ? "Email address or mobile number *" : emailOptional ? "Email address (optional)" : "Email address *"}<input className={inputClass} type={contactLogin ? "text" : "email"} required={!emailOptional} autoComplete={contactLogin ? "username" : "email"} readOnly={mode === "verify" || codeRequested} value={values.email} onChange={(event) => setValues({ ...values, email: event.target.value })} />{emailOptional && <span className="block text-xs font-normal text-muted-foreground">Leave email blank to receive a code by text message.</span>}</label>}
          {showPassword ? <label className="font-semibold">Password *<PasswordInput className={inputClass} required minLength={creating || phoneRecoveryVerified ? 6 : 1} autoComplete={creating || phoneRecoveryVerified ? "new-password" : "current-password"} value={values.password} onChange={(event) => setValues({ ...values, password: event.target.value })} />{creating || phoneRecoveryVerified ? <span className="mt-1 block text-xs font-normal text-muted-foreground">Choose a password with at least 6 characters.</span> : null}</label> : null}
          {((creating && showPassword) || phoneRecoveryVerified) ? <label className="font-semibold">Confirm password *<PasswordInput className={inputClass} required autoComplete="new-password" value={values.confirmPassword} onChange={(event) => setValues({ ...values, confirmPassword: event.target.value })} /></label> : null}
          {(mode === "verify" || (showContact && guided && codeRequested) || (mode === "forgot" && codeRequested && !phoneRecoveryVerified)) ? <label className="font-semibold">6-digit verification code<input className={inputClass} inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={code} onChange={(event) => setCode(event.target.value.replace(/\D/g, ""))} /></label> : null}
          {guided && signupStep === 3 && <label className="flex items-start gap-3 text-sm">
            <input type="checkbox" required checked={acceptedTerms} onChange={(event) => setAcceptedTerms(event.target.checked)} className="mt-0.5 size-4" />
            <span>I agree to the <a href="/terms" target="_blank" rel="noopener noreferrer" className="font-semibold underline">BNAK terms and conditions</a>.</span>
          </label>}
          {notice ? <p role="status" className="rounded-lg bg-secondary p-4 text-sm text-primary">{notice}</p> : null}
          {error ? <p role="alert" className="text-sm text-destructive">{error}</p> : null}
          <Button type="submit" disabled={busy || (guided && signupStep === 0 && !identityReady)} className="h-12">{busy ? <Loader2 className="animate-spin" /> : <Mail />}{guided ? ["Next", codeRequested ? (phoneCode ? "Verify text message code" : "Verify email code") : "Next", "Next", "Complete registration"][signupStep] : creating ? "Create account" : mode === "verify" ? "Verify email code" : mode === "forgot" ? (phoneRecoveryVerified ? "Save new password" : phoneCode ? (codeRequested ? "Verify code" : "Send verification code") : "Send reset link") : "Sign in"}</Button>
          {guided && signupStep === 0 && !eac && <Button type="button" variant="outline" onClick={() => { setRegistrationType(null); setIdentity(emptySignupIdentity); }}>Back</Button>}
          {guided && signupStep === 1 && codeRequested && <Button type="button" variant="outline" disabled={busy} onClick={() => void resend()}>{phoneCode ? "Resend text message" : "Resend email"}</Button>}
          {guided && ((signupStep === 1 && !codeRequested) || signupStep === 3 || (signupStep === 2 && !signupCodesEnabled)) && <Button type="button" variant="outline" disabled={busy} onClick={() => {
            setError(""); setNotice("");
            setSignupStep(signupStep - 1);
          }}>Back</Button>}
        </form>}
        {!assisting && (mode === "verify" ? <div className="mt-4 grid gap-3"><Button variant="outline" disabled={busy} onClick={() => void resend()}>Resend email</Button><Button variant="ghost" onClick={() => changeMode("signin")}>Back to sign in</Button></div> : mode === "signin" ? <div className="mt-4 grid gap-3"><Button variant="link" onClick={() => changeMode("forgot")}>Forgot password?</Button></div> : <Button className="mt-4" variant="link" onClick={() => changeMode("signin")}>Back to sign in</Button>)}
        {creating ? <p className="mt-5 text-sm text-muted-foreground">Account creation does not activate membership. Complete KYC and a verified payment activate it.</p> : null}
      </>}
    </section>
  </>;
}
