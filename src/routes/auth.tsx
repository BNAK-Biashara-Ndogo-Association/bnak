import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { createClient } from "@supabase/supabase-js";
import { useServerFn } from "@tanstack/react-start";
import { GoogleSignInButton } from "@/components/google-sign-in-button";
import { googleRegistrationTarget } from "@/lib/google-auth-return";
import { useEffect, useState, type FormEvent } from "react";
import { ArrowRight, ClipboardList, Loader2, LogOut, Mail, ShoppingBag, Store, User, UserPlus } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAccount } from "@/components/account-context";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/site-parts";
import { accountSchema } from "@/lib/account-rules";
import {
  accountModeForRegistration,
  parseRegistrationMode,
  shouldAskRegistrationTarget,
  type RegistrationMode,
} from "@/lib/registration-mode";
import { normalizePhone } from "@/lib/form-rules";
import { PasswordInput } from "@/components/password-input";
import { MemberMembershipPanel } from "@/components/member-membership";
import type { Tables } from "@/integrations/supabase/types";
import { getMembershipTier } from "@/lib/site-data";
import { EAC_COUNTRIES, EAC_PACKAGES } from "@/lib/eac-rules";
import { getMembershipWelcome } from "@/lib/registration.functions";

type LoanSummary = Pick<Tables<"loan_applications">, "id" | "application_reference" | "amount" | "status" | "created_at">;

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
const statusLabel = (status: string) => status.replaceAll("_", " ").replace(/\b\w/g, (letter) => letter.toUpperCase());

function Account() {
  const { user, loading } = useAccount();
  const navigate = useNavigate();
  const loadMembershipWelcome = useServerFn(getMembershipWelcome);
  const { tier, who, eac, eacCountry, assist, partner, kazi } = Route.useSearch();
  const queryClient = useQueryClient();
  const assisting = assist === "1" || who === "other";
  const hasRegistrationTarget = Boolean(tier || eac || partner || kazi || who || assisting);
  const membershipPackage = tier ? getMembershipTier(tier) : undefined;
  const [accountMode, setMode] = useState<"signin" | "create" | "verify" | "forgot" | "emailcode">(accountModeForRegistration(who));
  const mode = assisting ? "signin" : accountMode;
  const [values, setValues] = useState({ fullName: "", phone: "", email: "", password: "", confirmPassword: "" });
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [memberProfile, setMemberProfile] = useState<{ full_name: string; phone: string; bnak_member_number: string | null } | null>(null);
  const [loans, setLoans] = useState<LoanSummary[]>([]);
  useEffect(() => {
    let current = true;
    setMemberProfile(null);
    setLoans([]);
    if (user) {
      const userId = user.id;
      void Promise.all([
        supabase.from("profiles").select("full_name,phone,bnak_member_number").eq("id", userId).single(),
        supabase.from("loan_applications").select("id,application_reference,amount,status,created_at").eq("user_id", userId).order("created_at", { ascending: false }),
      ]).then(([profile, loanResult]) => {
        if (!current) return;
        setMemberProfile(profile.data);
        setLoans(loanResult.data ?? []);
      });
    }
    return () => { current = false; };
  }, [user?.id]);

  function changeMode(next: typeof mode) {
    setMode(next); setError(""); setNotice(""); setCode("");
    setValues((previous) => ({ ...previous, password: "", confirmPassword: "" }));
  }

  async function goToRegistration() {
    if (kazi) { await navigate({ to: "/kazi" }); return; }
    if (partner) { await navigate({ to: "/partners", search: { tier: partner }, hash: "register" }); return; }
    const selectedEac = EAC_PACKAGES.find((item) => item.id === eac);
    if (selectedEac) {
      const country = eacCountry && (EAC_COUNTRIES as readonly string[]).includes(eacCountry) ? eacCountry : undefined;
      await navigate({ to: "/member/eac", search: { package: selectedEac.id, ...(country ? { country } : {}) } });
      return;
    }
    await navigate({ to: "/join", search: { ...(tier ? { tier } : {}), ...(assisting ? { who: "other" as const } : {}) } });
  }

  async function continueAfterSignIn() {
    if (!hasRegistrationTarget) return;
    if (tier && !assisting && !eac && !partner && !kazi) {
      const membership = await loadMembershipWelcome({ data: {} });
      if (membership.found) return;
    }
    await goToRegistration();
  }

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
    await queryClient.cancelQueries(); queryClient.clear();
    const { error: signOutError } = await supabase.auth.signOut();
    if (signOutError) { setError(signOutError.message); return; }
    changeMode("signin");
    await navigate({ to: "/auth", replace: true });
  }

  async function submit(event: FormEvent) {
    event.preventDefault(); setError(""); setNotice(""); setBusy(true);
    try {
      if (mode === "create") {
        const parsed = accountSchema.safeParse(values);
        if (!parsed.success) throw new Error(parsed.error.issues[0]?.message ?? "Check your details");
        // A detached signup client never replaces a helper's current session.
        const signupClient = createClient(import.meta.env["VITE_SUPABASE_URL"], import.meta.env["VITE_SUPABASE_PUBLISHABLE_KEY"], {
          auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
        });
        const { data: signup, error: signupError } = await signupClient.auth.signUp({
          email: parsed.data.email, password: parsed.data.password,
          options: { emailRedirectTo: emailReturnUrl(), data: { full_name: parsed.data.fullName, phone: normalizePhone(parsed.data.phone), verification_email: parsed.data.email } },
        });
        if (signupError) throw signupError;
        if (signup.session) throw new Error("Email code verification is unavailable. Contact BNAK support.");
        setMode("verify");
        setValues((previous) => ({ ...previous, password: "", confirmPassword: "" }));
        setNotice("Check your email for the 6-digit verification code and enter it below.");
      } else if (mode === "verify") {
        if (!/^\d{6}$/.test(code.trim())) throw new Error("Enter the 6-digit code from your email");
        const { error: verificationError } = await supabase.auth.verifyOtp({ email: values.email, token: code.trim(), type: "signup" });
        if (verificationError) throw verificationError;
        await goToRegistration();
      } else if (mode === "emailcode") {
        if (!code) {
          const { error: otpError } = await supabase.auth.signInWithOtp({ email: values.email, options: { shouldCreateUser: false } });
          if (otpError) throw otpError;
          setCode(" ");
          setNotice("We emailed you a sign-in code. Enter it below.");
        } else {
          const token = code.trim();
          if (!/^\d{6,8}$/.test(token)) throw new Error("Enter the code from your email");
          const { error: codeError } = await supabase.auth.verifyOtp({ email: values.email, token, type: "email" });
          if (codeError) throw codeError;
          await continueAfterSignIn();
        }
      } else if (mode === "forgot") {
        const { error: resetError } = await supabase.auth.resetPasswordForEmail(values.email, { redirectTo: `${window.location.origin}/reset-password` });
        if (resetError) throw resetError;
        setNotice("Check your email for a password reset link.");
      } else {
        const { error: signinError } = await supabase.auth.signInWithPassword({ email: values.email, password: values.password });
        if (signinError) throw signinError;
        await continueAfterSignIn();
      }
    } catch (caught) { setError(caught instanceof Error ? caught.message : "Please try again"); }
    finally { setBusy(false); }
  }

  async function resend() {
    setBusy(true); setError("");
    try {
      const { error: resendError } = await supabase.auth.resend({ type: "signup", email: values.email, options: { emailRedirectTo: emailReturnUrl() } });
      if (resendError) throw resendError;
      setNotice("Another confirmation email has been requested. Check your inbox and spam folder.");
    } catch (caught) { setError(caught instanceof Error ? caught.message : "Please try again"); }
    finally { setBusy(false); }
  }

  if (loading) return <div className="flex justify-center py-16"><Loader2 aria-label="Loading account" className="animate-spin text-primary" /></div>;

  if (user && !assisting) return (
    <section className="mx-auto grid max-w-6xl gap-6 px-5 py-8 md:py-10">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border bg-card p-5 sm:p-6">
        <div className="min-w-0">
          <h1 className="font-display text-2xl font-extrabold text-primary md:text-3xl">My BNAK account</h1>
          <p className="mt-1.5 break-all text-sm text-muted-foreground">{user.email}</p>
        </div>
        <Button type="button" variant="outline" onClick={() => void signOut()}><LogOut aria-hidden="true" /> Sign out</Button>
        {error && <p role="alert" className="w-full text-sm text-destructive">{error}</p>}
      </div>

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="grid min-w-0 gap-5">
          {hasRegistrationTarget && <Button size="lg" className="w-full sm:w-fit" onClick={() => void goToRegistration()}>Continue registration <ArrowRight /></Button>}
          <MemberMembershipPanel key={user.id} userId={user.id} profile={memberProfile} onContinueRegistration={hasRegistrationTarget ? undefined : goToRegistration} />
        </div>

        <div className="grid min-w-0 gap-5">
          <section className="rounded-2xl border bg-card p-4 sm:p-5" aria-labelledby="member-tools">
            <h2 id="member-tools" className="font-display text-lg font-bold text-primary">Member tools</h2>
            <div className="mt-3 grid grid-cols-2 gap-2 lg:grid-cols-1">
              <Link to="/member/buy-bnak" className="flex min-w-0 flex-wrap items-center gap-2 rounded-xl border p-3 hover:border-primary hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">
                <ShoppingBag className="size-5 shrink-0 text-primary" aria-hidden="true" />
                <span className="min-w-0"><strong className="block text-sm">BUY BNAK</strong><span className="block text-xs text-muted-foreground">My poster</span></span>
              </Link>
              <Link to="/member/kazi" className="flex min-w-0 flex-wrap items-center gap-2 rounded-xl border p-3 hover:border-primary hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">
                <Store className="size-5 shrink-0 text-primary" aria-hidden="true" />
                <span className="min-w-0"><strong className="block text-sm">BNAK KAZI</strong><span className="block text-xs text-muted-foreground">My opportunities</span></span>
              </Link>
            </div>
            <Button asChild variant="outline" className="mt-3 w-full whitespace-normal"><Link to="/join" search={{ who: "other", ...(tier ? { tier } : {}) }}><UserPlus /> Register someone else</Link></Button>
          </section>
          {loans.length ? <section aria-label="My loan applications" className="grid gap-3 rounded-2xl border bg-card p-4 sm:p-5"><h2 className="flex items-center gap-2 font-display text-lg font-bold text-primary"><ClipboardList /> My loan applications</h2>{loans.map((application) => <div key={application.id} className="rounded-lg bg-secondary p-3 text-sm"><div className="flex flex-wrap items-center justify-between gap-2"><strong>{application.application_reference ?? "Loan application"}</strong><span className="font-semibold text-primary">{statusLabel(application.status)}</span></div><p className="mt-1 text-xs text-muted-foreground">KSh {application.amount.toLocaleString("en-KE")} · {new Intl.DateTimeFormat("en-KE", { dateStyle: "medium" }).format(new Date(application.created_at))}</p></div>)}</section> : null}
        </div>
      </div>
    </section>
  );

  const creating = mode === "create";
  return <>
    <PageHeader eyebrow={assisting ? "Register someone else" : "Your account"} title={assisting ? (user ? "Continue to applicant registration" : "Sign in to register someone else") : creating ? "Create your BNAK account" : mode === "verify" ? "Confirm your email" : mode === "forgot" ? "Reset your password" : "Welcome to BNAK"} intro={assisting ? "Use your own account to register the applicant and track their application." : "Your own account keeps your details and ID documents separate."} />
    <section className="mx-auto max-w-lg px-5 py-10">
      {user && assisting ? <div className="grid gap-4">
        <p className="font-semibold">Signed in as {user.email}</p>
        <Button size="lg" onClick={() => void goToRegistration()}>Continue registration <ArrowRight /></Button>
        <Button variant="outline" onClick={() => void signOut()}>Sign out</Button>
      </div> : <>
        {membershipPackage && !assisting && !eac && !partner && !kazi && <div className="mb-5 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-primary/30 bg-secondary p-4 text-sm">
          <div><span className="block text-xs text-muted-foreground">Selected membership</span><strong className="text-primary">{membershipPackage.name}</strong></div>
          <span className="font-bold text-primary">{membershipPackage.price}</span>
        </div>}
        {!assisting && mode !== "verify" && mode !== "forgot" && mode !== "emailcode" ? <div className="mb-6 grid grid-cols-2 gap-1 rounded-xl bg-secondary p-1">
          <Button variant={mode === "signin" ? "default" : "ghost"} aria-pressed={mode === "signin"} onClick={() => changeMode("signin")} className="h-11">Sign in</Button>
          <Button variant={creating ? "default" : "ghost"} aria-pressed={creating} onClick={() => changeMode("create")} className="h-11">Create account</Button>
        </div> : null}
        {mode === "signin" || mode === "create" ? <div className="mb-6 grid gap-4">
          <GoogleSignInButton destination={mode === "signin" && !hasRegistrationTarget ? "/auth" : googleRegistrationTarget({ tier, eac, eacCountry, partner, kazi, who: assisting ? "other" : who })} disabled={busy} signUp={creating} />
          <div className="flex items-center gap-3 text-xs text-muted-foreground"><span className="h-px flex-1 bg-border" />or continue with email<span className="h-px flex-1 bg-border" /></div>
        </div> : null}
        <form onSubmit={(event) => void submit(event)} className="grid gap-4">
          {creating ? <>
            {shouldAskRegistrationTarget(who) ? <fieldset className="rounded-2xl border bg-card p-4 shadow-sm">
              <legend className="px-1 text-sm font-semibold">Who are you registering?</legend>
              <div className="grid grid-cols-1 gap-3 min-[420px]:grid-cols-2" role="group" aria-label="Who are you registering?">
                <Button type="button" variant="default" aria-pressed="true" className="h-auto min-h-24 justify-start whitespace-normal rounded-xl px-3 py-3 text-left sm:px-4">
                  <span className="flex items-center gap-2 sm:gap-3"><span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary-foreground/15 sm:h-9 sm:w-9"><User className="h-4 w-4" /></span><span><span className="block text-[13px] font-semibold leading-5 sm:text-sm">Myself</span><span className="mt-0.5 block text-xs font-normal leading-4 text-primary-foreground/80">I am the applicant</span></span></span>
                </Button>
                <Button asChild variant="outline" className="h-auto min-h-24 justify-start whitespace-normal rounded-xl px-3 py-3 text-left sm:px-4">
                  <Link to="/auth" search={{ assist: "1", ...(tier ? { tier } : {}), ...(eac ? { eac } : {}), ...(eacCountry ? { eacCountry } : {}) }} onClick={() => changeMode("signin")}><span className="flex items-center gap-2 sm:gap-3"><span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-secondary sm:h-9 sm:w-9"><UserPlus className="h-4 w-4" /></span><span><span className="block text-[13px] font-semibold leading-5 sm:text-sm">Someone else</span><span className="mt-0.5 block text-xs font-normal leading-4 text-muted-foreground">Help another person</span></span></span></Link>
                </Button>
              </div>
            </fieldset> : null}
            <label className="font-semibold">Full name *<input className={inputClass} required autoComplete="name" value={values.fullName} onChange={(event) => setValues({ ...values, fullName: event.target.value })} /></label>
            <label className="font-semibold">Phone number *<input className={inputClass} type="tel" required autoComplete="tel" value={values.phone} onChange={(event) => setValues({ ...values, phone: event.target.value })} /></label>
          </> : null}
          <label className="font-semibold">{assisting ? "Your email address" : "Email address"} *<input className={inputClass} type="email" required autoComplete="email" readOnly={mode === "verify"} value={values.email} onChange={(event) => setValues({ ...values, email: event.target.value })} /></label>
          {mode !== "verify" && mode !== "forgot" && mode !== "emailcode" ? <label className="font-semibold">Password *<PasswordInput className={inputClass} required minLength={creating ? 6 : 1} autoComplete={creating ? "new-password" : "current-password"} value={values.password} onChange={(event) => setValues({ ...values, password: event.target.value })} />{creating ? <span className="mt-1 block text-xs font-normal text-muted-foreground">Choose any password you want, using at least 6 characters.</span> : null}</label> : null}
          {creating ? <label className="font-semibold">Confirm password *<PasswordInput className={inputClass} required autoComplete="new-password" value={values.confirmPassword} onChange={(event) => setValues({ ...values, confirmPassword: event.target.value })} /></label> : null}
          {mode === "emailcode" && code ? <label className="font-semibold">Sign-in code from email<input className={inputClass} inputMode="numeric" autoComplete="one-time-code" maxLength={8} value={code.trim()} onChange={(event) => setCode(event.target.value.replace(/\D/g, "") || " ")} /></label> : null}
          {mode === "verify" ? <label className="font-semibold">6-digit verification code<input className={inputClass} inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={code} onChange={(event) => setCode(event.target.value.replace(/\D/g, ""))} /></label> : null}
          {notice ? <p role="status" className="rounded-lg bg-secondary p-4 text-sm text-primary">{notice}</p> : null}
          {error ? <p role="alert" className="text-sm text-destructive">{error}</p> : null}
          <Button type="submit" disabled={busy} className="h-12">{busy ? <Loader2 className="animate-spin" /> : <Mail />}{creating ? "Create account" : mode === "verify" ? "Verify email code" : mode === "forgot" ? "Send reset link" : mode === "emailcode" ? (code ? "Sign in with code" : "Email me a code") : "Sign in"}</Button>
        </form>
        {!assisting && (mode === "verify" ? <div className="mt-4 grid gap-3"><Button variant="outline" disabled={busy} onClick={() => void resend()}>Resend email</Button><Button variant="ghost" onClick={() => changeMode("signin")}>Back to sign in</Button></div> : mode === "signin" ? <div className="mt-4 grid gap-3"><Button variant="outline" onClick={() => changeMode("emailcode")}><Mail /> Sign in with an email code</Button><Button variant="link" onClick={() => changeMode("forgot")}>Forgot password?</Button><Button asChild variant="outline"><Link to="/auth" search={{ assist: "1", ...(tier ? { tier } : {}) }}><UserPlus /> Register another person</Link></Button></div> : <Button className="mt-4" variant="link" onClick={() => changeMode("signin")}>Back to sign in</Button>)}
        {creating ? <p className="mt-5 text-sm text-muted-foreground">Account creation does not activate membership. Complete KYC and a verified payment activate it.</p> : null}
      </>}
    </section>
  </>;
}
