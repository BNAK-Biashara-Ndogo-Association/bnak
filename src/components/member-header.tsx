import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate } from "@tanstack/react-router";
import { LogOut } from "lucide-react";
import { toast } from "sonner";
import bnakLogo from "@/assets/bnak-logo.png";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";

const memberNavigation = [
  { id: "member-overview", label: "Overview" },
  { id: "member-membership", label: "Membership" },
  { id: "member-credentials", label: "Credentials" },
  { id: "member-tools", label: "Member tools" },
] as const;

export function MemberHeader() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [signingOut, setSigningOut] = useState(false);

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

  return (
    <header className="border-b bg-background">
      <div className="brand-rule h-1 w-full" />
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-6 gap-y-3 px-4 py-3 sm:px-5">
        <Link to="/" className="flex items-center gap-3" aria-label="BNAK home">
          <img src={bnakLogo} alt="BNAK" width={1508} height={464} className="h-8 w-auto sm:h-9" />
          <span className="border-l pl-3 text-sm font-bold text-primary">Member portal</span>
        </Link>
        <Button type="button" variant="outline" size="sm" disabled={signingOut} onClick={() => void signOut()}>
          <LogOut aria-hidden="true" /> {signingOut ? "Signing out…" : "Sign out"}
        </Button>
        <nav aria-label="Member account" className="flex w-full flex-wrap gap-1">
          {memberNavigation.map(({ id, label }) => (
            <Link
              key={id}
              to="/member"
              hash={id}
              className="inline-flex min-h-10 items-center rounded-lg px-3 text-sm font-semibold text-muted-foreground hover:bg-secondary hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              {label}
            </Link>
          ))}
        </nav>
      </div>
    </header>
  );
}
