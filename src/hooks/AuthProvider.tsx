import { createContext, useContext, useState, useCallback, type ReactNode } from "react";
import { authStorage } from "../api/client";
import type { UserSummary } from "../types/api";

interface AuthState {
  isAuthenticated: boolean;
  user: UserSummary | null;
  setSession: (user: UserSummary) => void;
  clearSession: () => void;
}

export const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<UserSummary | null>(
    () => authStorage.getUser() as UserSummary | null
  );

  const setSession = useCallback((u: UserSummary) => {
    setUser(u);
  }, []);

  const clearSession = useCallback(() => {
    authStorage.clear();
    setUser(null);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        isAuthenticated: Boolean(authStorage.getToken()) && user !== null,
        user,
        setSession,
        clearSession,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}