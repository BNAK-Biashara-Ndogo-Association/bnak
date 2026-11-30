import { createContext, useContext, type ReactNode } from "react";
import type { User } from "@supabase/supabase-js";

const AccountContext = createContext<{ user: User | null; loading: boolean }>({ user: null, loading: true });

export function AccountProvider({ user, loading, children }: { user: User | null; loading: boolean; children: ReactNode }) {
  return <AccountContext.Provider value={{ user, loading }}>{children}</AccountContext.Provider>;
}

export function useAccount() {
  return useContext(AccountContext);
}