import { createContext, useContext } from 'react';
import type { LoginPayload, RegisterPayload, UserSummary } from '../types/api';

export interface AuthContextValue {
  user: UserSummary | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  isAdmin: boolean;
  sessionNotice: string | null;
  clearSessionNotice: () => void;
  login: (payload: LoginPayload) => Promise<UserSummary>;
  register: (payload: RegisterPayload) => Promise<UserSummary>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<UserSummary | null>;
}

export const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return ctx;
}
