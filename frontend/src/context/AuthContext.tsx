import React, { useCallback, useEffect, useState } from 'react';
import { AuthContext } from '../hooks/useAuth';
import { onSessionExpired, setAccessToken } from '../services/apiClient';
import { authService } from '../services/authService';
import type { LoginPayload, RegisterPayload, UserSummary } from '../types/api';

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<UserSummary | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [sessionNotice, setSessionNotice] = useState<string | null>(null);

  useEffect(() => {
    onSessionExpired(() => {
      setUser(null);
      setAccessToken(null);
      setSessionNotice('Your session has expired. Please sign in again to continue.');
    });
    return () => onSessionExpired(null);
  }, []);

  useEffect(() => {
    let active = true;
    const bootstrapSession = async () => {
      try {
        const refreshedUser = await authService.refreshSession();
        if (active && refreshedUser) {
          setUser(refreshedUser);
        }
      } catch {
        if (active) setUser(null);
      } finally {
        if (active) setIsLoading(false);
      }
    };
    bootstrapSession();
    return () => {
      active = false;
    };
  }, []);

  const login = useCallback(async (payload: LoginPayload) => {
    const res = await authService.login(payload);
    setUser(res.user);
    setSessionNotice(null);
    return res.user;
  }, []);

  const register = useCallback(async (payload: RegisterPayload) => {
    const res = await authService.register(payload);
    setUser(res.user);
    setSessionNotice(null);
    return res.user;
  }, []);

  const logout = useCallback(async () => {
    try {
      await authService.logout();
    } finally {
      setUser(null);
    }
  }, []);

  const refreshUser = useCallback(async () => {
    try {
      const me = await authService.getMe();
      setUser(me);
      return me;
    } catch {
      return null;
    }
  }, []);

  const clearSessionNotice = useCallback(() => setSessionNotice(null), []);

  return (
    <AuthContext.Provider
      value={{
        user,
        isLoading,
        isAuthenticated: Boolean(user),
        isAdmin: Boolean(user && user.role === 'ADMIN'),
        sessionNotice,
        clearSessionNotice,
        login,
        register,
        logout,
        refreshUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};
