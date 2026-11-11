import { authStorage } from "../api/client";
import type { UserSummary } from "../types/api";

interface AuthState {
  isAuthenticated: boolean;
  user: UserSummary | null;
}

export function useAuth(): AuthState {
  const token = authStorage.getToken();
  const user = authStorage.getUser() as UserSummary | null;
  return {
    isAuthenticated: Boolean(token),
    user,
  };
}
