import { useEffect, useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { ClipboardList, CreditCard, IdCard, Loader2, ShoppingBag, Store, UserPlus } from "lucide-react";
import { toast } from "sonner";

import { MemberHeader } from "@/components/member-header";
import { MemberMembershipPanel } from "@/components/member-membership";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { useAccount } from "@/components/account-context";
import type { Tables } from "@/integrations/supabase/types";

type LoanSummary = Pick<Tables<"loan_applications">, "id" | "application_reference" | "amount" | "status" | "created_at">;
type MemberProfile = { full_name: string; phone: string; bnak_member_number: string | null };
const statusLabel = (status: string) => status.replaceAll("_", " ").replace(/\b\w/g, (letter) => letter.toUpperCase());

export function MemberAccountDashboard() {
  const { user, loading } = useAccount();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const userId = user?.id;
  const [memberProfile, setMemberProfile] = useState<MemberProfile | null>(null);
  const [loans, setLoans] = useState<LoanSummary[]>([]);
  const [signingOut, setSigningOut] = useState(false);

  useEffect(() => {
    let current = true;
    setMemberProfile(null);
    setLoans([]);
    if (userId) {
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
  }, [userId]);

  async function signOut() {
    setSigningOut(true);
    try {
      await queryClient.cancelQueries();
      queryClient.clear();
      const { error } = await supabase.auth.signOut();
      if (error) throw error;
      await navigate({ to: "/auth", replace: true });
    } catch {
      toast.error("Sign-out failed. Please try again.");
    } finally {
      setSigningOut(false);
    }
  }

  if (loading || !user) return <div className="flex justify-center py-16"><Loader2 aria-label="Loading member account" className="animate-spin text-primary" /></div>;

  return <>
    <MemberHeader signingOut={signingOut} onSignOut={() => void signOut()} />
    <section className="mx-auto grid w-full max-w-6xl gap-6 px-5 py-8 md:py-10">
      <div id="member-overview" className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border bg-card p-5 sm:p-6">
        <div className="min-w-0">
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-accent">Member account</p>
          <h1 className="mt-2 font-display text-2xl font-extrabold text-primary md:text-3xl">Welcome back{memberProfile?.full_name ? `, ${memberProfile.full_name.split(" ")[0]}` : ""}</h1>
          <p className="mt-1.5 break-all text-sm text-muted-foreground">{user.email}</p>
        </div>
        <Link to="/" className="text-sm font-semibold text-primary hover:underline">Visit BNAK website</Link>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <a href="#member-membership" className="rounded-2xl border bg-card p-5 hover:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">
          <div className="flex items-start justify-between gap-3"><div><p className="text-sm font-semibold text-muted-foreground">Member number</p><p className="mt-2 break-all font-display text-xl font-extrabold text-primary">{memberProfile?.bnak_member_number ?? "Pending activation"}</p></div><IdCard className="size-5 text-primary" aria-hidden="true" /></div>
        </a>
        <a href="#member-membership" className="rounded-2xl border bg-card p-5 hover:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">
          <div className="flex items-start justify-between gap-3"><div><p className="text-sm font-semibold text-muted-foreground">Membership &amp; credentials</p><p className="mt-2 font-display text-xl font-extrabold text-primary">Manage membership</p></div><CreditCard className="size-5 text-primary" aria-hidden="true" /></div>
        </a>
        <article className="rounded-2xl border bg-card p-5">
          <div className="flex items-start justify-between gap-3"><div><p className="text-sm font-semibold text-muted-foreground">Loan applications</p><p className="mt-2 font-display text-3xl font-extrabold text-primary">{loans.length.toLocaleString("en-KE")}</p></div><ClipboardList className="size-5 text-primary" aria-hidden="true" /></div>
        </article>
      </div>

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="grid min-w-0 gap-5">
          <div id="member-membership" className="grid min-w-0 gap-5">
            <MemberMembershipPanel key={user.id} userId={user.id} profile={memberProfile} onContinueRegistration={() => navigate({ to: "/join" })} />
          </div>
          {loans.length ? <section aria-label="My loan applications" className="grid gap-3 rounded-2xl border bg-card p-4 sm:p-5"><h2 className="flex items-center gap-2 font-display text-lg font-bold text-primary"><ClipboardList /> My loan applications</h2>{loans.map((application) => <div key={application.id} className="rounded-lg bg-secondary p-3 text-sm"><div className="flex flex-wrap items-center justify-between gap-2"><strong>{application.application_reference ?? "Loan application"}</strong><span className="font-semibold text-primary">{statusLabel(application.status)}</span></div><p className="mt-1 text-xs text-muted-foreground">KSh {application.amount.toLocaleString("en-KE")} · {new Intl.DateTimeFormat("en-KE", { dateStyle: "medium" }).format(new Date(application.created_at))}</p></div>)}</section> : null}
        </div>

        <aside id="member-tools" className="grid min-w-0 gap-5 rounded-2xl border bg-card p-4 sm:p-5">
          <div>
            <h2 className="font-display text-lg font-bold text-primary">Member tools</h2>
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
            <Button asChild variant="outline" className="mt-3 w-full whitespace-normal"><Link to="/join" search={{ who: "other" }}><UserPlus /> Register someone else</Link></Button>
          </div>
        </aside>
      </div>
    </section>
  </>;
}
