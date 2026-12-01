import { createContext, useContext, type ReactNode } from "react";
import type { User } from "@supabase/supabase-js";

type AccountState = {
  user: User | null;
  loading: boolean;
  recoveryUserId: string | null;
  clearRecovery: () => void;
};

const AccountContext = createContext<AccountState>({ user: null, loading: true, recoveryUserId: null, clearRecovery: () => {} });

export function AccountProvider({ children, ...account }: AccountState & { children: ReactNode }) {
  return <AccountContext.Provider value={account}>{children}</AccountContext.Provider>;
}

export function useAccount() {
  return useContext(AccountContext);
}
