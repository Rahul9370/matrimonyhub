import { apiClient } from './apiClient';
import type {
  BlockedProfile,
  Interest,
  ReportReason,
  ShortlistedProfile,
} from '../types/api';

export const interactionService = {
  async getInterests(direction: 'all' | 'received' | 'sent' | 'accepted' = 'all'): Promise<Interest[]> {
    const res = await apiClient.get<Interest[]>('/interactions/interests/', {
      params: { direction },
    });
    return res.data;
  },

  async sendInterest(targetProfileId: string, message = ''): Promise<Interest> {
    const res = await apiClient.post<Interest>('/interactions/interests/', {
      target_profile_id: targetProfileId,
      message,
    });
    return res.data;
  },

  async respondToInterest(
    interestId: string,
    action: 'accept' | 'reject' | 'cancel',
  ): Promise<Interest> {
    const res = await apiClient.post<Interest>(`/interactions/interests/${interestId}/respond/`, {
      action,
    });
    return res.data;
  },

  async getShortlist(): Promise<ShortlistedProfile[]> {
    const res = await apiClient.get<ShortlistedProfile[]>('/interactions/shortlist/');
    return res.data;
  },

  async addToShortlist(targetProfileId: string, note = ''): Promise<ShortlistedProfile> {
    const res = await apiClient.post<ShortlistedProfile>('/interactions/shortlist/', {
      target_profile_id: targetProfileId,
      note,
    });
    return res.data;
  },

  async removeFromShortlist(profileId: string): Promise<void> {
    await apiClient.delete(`/interactions/shortlist/${profileId}/`);
  },

  async getBlockedProfiles(): Promise<BlockedProfile[]> {
    const res = await apiClient.get<BlockedProfile[]>('/interactions/blocks/');
    return res.data;
  },

  async blockProfile(targetProfileId: string, reason = ''): Promise<BlockedProfile> {
    const res = await apiClient.post<BlockedProfile>('/interactions/blocks/', {
      target_profile_id: targetProfileId,
      reason,
    });
    return res.data;
  },

  async unblockUser(userId: string): Promise<void> {
    await apiClient.delete(`/interactions/blocks/${userId}/`);
  },

  async reportProfile(payload: {
    target_profile_id: string;
    reason: ReportReason;
    details: string;
  }): Promise<{ id: string; status: string; detail: string }> {
    const res = await apiClient.post<{ id: string; status: string; detail: string }>(
      '/interactions/reports/',
      payload,
    );
    return res.data;
  },
};
