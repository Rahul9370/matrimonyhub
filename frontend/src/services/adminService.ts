import { apiClient } from './apiClient';
import type {
  AdminAuditLog,
  AdminProfileModeration,
  AdminReport,
  AdminStats,
  AdminUser,
  ModerationStatus,
  ReportStatus,
} from '../types/api';

export const adminService = {
  async getStats(): Promise<AdminStats> {
    const res = await apiClient.get<AdminStats>('/admin/stats/');
    return res.data;
  },

  async getUsers(accountStatus = ''): Promise<AdminUser[]> {
    const res = await apiClient.get<AdminUser[]>('/admin/users/', {
      params: accountStatus ? { account_status: accountStatus } : undefined,
    });
    return res.data;
  },

  async updateUserStatus(userId: string, action: 'suspend' | 'activate'): Promise<AdminUser> {
    const res = await apiClient.post<AdminUser>(`/admin/users/${userId}/status/`, { action });
    return res.data;
  },

  async getProfiles(moderationStatus = ''): Promise<AdminProfileModeration[]> {
    const res = await apiClient.get<AdminProfileModeration[]>('/admin/profiles/', {
      params: moderationStatus ? { moderation_status: moderationStatus } : undefined,
    });
    return res.data;
  },

  async moderateProfile(
    profileId: string,
    decision: ModerationStatus,
    notes = '',
  ): Promise<AdminProfileModeration> {
    const res = await apiClient.post<AdminProfileModeration>(
      `/admin/profiles/${profileId}/moderate/`,
      { decision, notes },
    );
    return res.data;
  },

  async getReports(status = ''): Promise<AdminReport[]> {
    const res = await apiClient.get<AdminReport[]>('/admin/reports/', {
      params: status ? { status } : undefined,
    });
    return res.data;
  },

  async resolveReport(
    reportId: string,
    payload: {
      status: Exclude<ReportStatus, 'OPEN'>;
      resolution_notes?: string;
      suspend_reported_user?: boolean;
    },
  ): Promise<AdminReport> {
    const res = await apiClient.post<AdminReport>(`/admin/reports/${reportId}/resolve/`, payload);
    return res.data;
  },

  async getAuditLogs(): Promise<AdminAuditLog[]> {
    const res = await apiClient.get<AdminAuditLog[]>('/admin/audit-logs/');
    return res.data;
  },
};
