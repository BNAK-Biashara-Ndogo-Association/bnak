import { Link } from "@tanstack/react-router";
import { LogOut } from "lucide-react";
import bnakLogo from "@/assets/bnak-logo.png";
import { Button } from "@/components/ui/button";

const memberNavigation = [
  { id: "member-overview", label: "Overview" },
  { id: "member-membership", label: "Membership" },
  { id: "member-credentials", label: "Credentials" },
  { id: "member-tools", label: "Member tools" },
] as const;

export function MemberHeader({
  signingOut,
  onSignOut,
}: {
  signingOut: boolean;
  onSignOut: () => void;
}) {
  return (
    <header className="border-b bg-background">
      <div className="brand-rule h-1 w-full" />
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-6 gap-y-3 px-4 py-3 sm:px-5">
        <Link to="/" className="flex items-center gap-3" aria-label="BNAK home">
          <img src={bnakLogo} alt="BNAK" width={1508} height={464} className="h-8 w-auto sm:h-9" />
          <span className="border-l pl-3 text-sm font-bold text-primary">Member portal</span>
        </Link>
        <Button type="button" variant="outline" size="sm" disabled={signingOut} onClick={onSignOut}>
          <LogOut aria-hidden="true" /> {signingOut ? "Signing out…" : "Sign out"}
        </Button>
        <nav aria-label="Member account" className="flex w-full flex-wrap gap-1">
          {memberNavigation.map(({ id, label }) => (
            <a
              key={id}
              href={`#${id}`}
              className="inline-flex min-h-10 items-center rounded-lg px-3 text-sm font-semibold text-muted-foreground hover:bg-secondary hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              {label}
            </a>
          ))}
        </nav>
      </div>
    </header>
  );
}
