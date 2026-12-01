import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate } from "@tanstack/react-router";
import { LogOut } from "lucide-react";
import { toast } from "sonner";
import bnakLogo from "@/assets/bnak-logo.png";
import { useAccount } from "@/components/account-context";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";

const adminNavigation = [
  { to: "/admin/operations", label: "Membership & operations" },
  { to: "/admin/parcel-agents", label: "Agent administration" },
  { to: "/admin/biashara-monday", label: "Biashara Monday" },
] as const;

export function AdminHeader() {
  const { user } = useAccount();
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
      await navigate({ to: "/admin", replace: true });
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
        <Link to="/admin/operations" className="flex items-center gap-3">
          <img src={bnakLogo} alt="BNAK" width={1508} height={464} className="h-8 w-auto sm:h-9" />
          <span className="border-l pl-3 text-sm font-bold text-primary">Administration</span>
        </Link>
        {user && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="sm:order-last"
            disabled={signingOut}
            onClick={() => void signOut()}
          >
            <LogOut aria-hidden="true" /> Sign out
          </Button>
        )}
        {user && (
          <nav aria-label="Administration" className="flex w-full flex-wrap gap-1 sm:w-auto">
            {adminNavigation.map(({ to, label }) => (
              <Link
                key={to}
                to={to}
                activeOptions={{ exact: true }}
                className="inline-flex min-h-10 items-center rounded-lg px-3 text-sm font-semibold text-muted-foreground hover:bg-secondary hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                activeProps={{ className: "bg-secondary text-primary" }}
              >
                {label}
              </Link>
            ))}
          </nav>
        )}
      </div>
    </header>
  );
}
