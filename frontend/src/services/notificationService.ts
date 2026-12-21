import { apiClient } from './apiClient';
import type { NotificationItem, NotificationListResponse } from '../types/api';

export const notificationService = {
  async getNotifications(): Promise<NotificationListResponse> {
    const res = await apiClient.get<NotificationListResponse>('/notifications/');
    return res.data;
  },

  async markRead(notificationId: string): Promise<NotificationItem> {
    const res = await apiClient.post<NotificationItem>(`/notifications/${notificationId}/read/`, {});
    return res.data;
  },

  async markAllRead(): Promise<{ detail: string }> {
    const res = await apiClient.post<{ detail: string }>('/notifications/mark-all-read/', {});
    return res.data;
  },
};
