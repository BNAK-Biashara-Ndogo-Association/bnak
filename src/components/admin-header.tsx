import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { LogOut } from "lucide-react";
import { toast } from "sonner";
import bnakLogo from "@/assets/bnak-logo.png";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";

const adminNavigation = [
  { section: "overview", label: "Overview" },
  { section: "operations", label: "Membership & operations" },
  { section: "parcel-agents", label: "Agent administration" },
  { section: "biashara-monday", label: "Biashara Monday" },
] as const;

export type AdminSection = (typeof adminNavigation)[number]["section"];

export function AdminHeader({
  section,
  onSectionChange,
}: {
  section: AdminSection;
  onSectionChange: (section: AdminSection) => void;
}) {
  const queryClient = useQueryClient();
  const [signingOut, setSigningOut] = useState(false);

  async function signOut() {
    setSigningOut(true);
    try {
      await queryClient.cancelQueries();
      queryClient.clear();
      const { error } = await supabase.auth.signOut();
      if (error) throw error;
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
        <div className="flex items-center gap-3">
          <img src={bnakLogo} alt="BNAK" width={1508} height={464} className="h-8 w-auto sm:h-9" />
          <span className="border-l pl-3 text-sm font-bold text-primary">Administration</span>
        </div>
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
        <nav aria-label="Administration" className="flex w-full flex-wrap gap-1 sm:w-auto">
          {adminNavigation.map(({ section: target, label }) => (
            <button
              key={target}
              type="button"
              aria-pressed={target === section}
              onClick={() => onSectionChange(target)}
              className="inline-flex min-h-10 items-center rounded-lg px-3 text-sm font-semibold text-muted-foreground aria-pressed:bg-secondary aria-pressed:text-primary hover:bg-secondary hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              {label}
            </button>
          ))}
        </nav>
      </div>
    </header>
  );
}
