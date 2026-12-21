import { apiClient, refreshAccessToken, setAccessToken } from './apiClient';
import type { AuthResponse, LoginPayload, RegisterPayload, UserSummary } from '../types/api';

export const authService = {
  async register(payload: RegisterPayload): Promise<AuthResponse> {
    const res = await apiClient.post<AuthResponse>('/auth/register/', payload);
    setAccessToken(res.data.access_token);
    return res.data;
  },

  async login(payload: LoginPayload): Promise<AuthResponse> {
    const res = await apiClient.post<AuthResponse>('/auth/login/', payload);
    setAccessToken(res.data.access_token);
    return res.data;
  },

  async refreshSession(): Promise<UserSummary | null> {
    const token = await refreshAccessToken();
    if (!token) return null;
    const res = await apiClient.get<UserSummary>('/auth/me/');
    return res.data;
  },

  async logout(): Promise<void> {
    try {
      await apiClient.post('/auth/logout/');
    } finally {
      setAccessToken(null);
    }
  },

  async getMe(): Promise<UserSummary> {
    const res = await apiClient.get<UserSummary>('/auth/me/');
    return res.data;
  },

  async requestPasswordReset(email: string): Promise<{ detail: string }> {
    const res = await apiClient.post<{ detail: string }>('/auth/password-reset/', { email });
    return res.data;
  },

  async confirmPasswordReset(payload: {
    uid: string;
    token: string;
    new_password: string;
  }): Promise<{ detail: string }> {
    const res = await apiClient.post<{ detail: string }>('/auth/password-reset/confirm/', payload);
    return res.data;
  },

  async deleteAccount(payload: { password: string; reason?: string }): Promise<{ detail: string }> {
    const res = await apiClient.post<{ detail: string }>('/auth/delete-account/', payload);
    setAccessToken(null);
    return res.data;
  },
};
