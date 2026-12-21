import { apiClient } from './apiClient';
import type {
  MyProfile,
  PartnerPreference,
  ProfileDetail,
  ProfilePhoto,
  PublicProfileCard,
} from '../types/api';

export const profileService = {
  async getFeatured(): Promise<PublicProfileCard[]> {
    const res = await apiClient.get<PublicProfileCard[]>('/profiles/featured/');
    return res.data;
  },

  async getMyProfile(): Promise<MyProfile> {
    const res = await apiClient.get<MyProfile>('/profiles/me/');
    return res.data;
  },

  async updateMyProfile(payload: Partial<MyProfile>): Promise<MyProfile> {
    const res = await apiClient.patch<MyProfile>('/profiles/me/', payload);
    return res.data;
  },

  async getProfileDetail(profileId: string): Promise<ProfileDetail> {
    const res = await apiClient.get<ProfileDetail>(`/profiles/${profileId}/`);
    return res.data;
  },

  async getRecentlyViewed(): Promise<PublicProfileCard[]> {
    const res = await apiClient.get<PublicProfileCard[]>('/profiles/recently-viewed/');
    return res.data;
  },

  async uploadPhoto(file: File, isPrimary = false): Promise<ProfilePhoto> {
    const formData = new FormData();
    formData.append('image', file);
    formData.append('is_primary', String(isPrimary));
    const res = await apiClient.post<ProfilePhoto>('/profiles/photos/', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return res.data;
  },

  async setPrimaryPhoto(photoId: string): Promise<ProfilePhoto> {
    const res = await apiClient.patch<ProfilePhoto>(`/profiles/photos/${photoId}/`, {});
    return res.data;
  },

  async deletePhoto(photoId: string): Promise<void> {
    await apiClient.delete(`/profiles/photos/${photoId}/`);
  },

  async getMyPreferences(): Promise<PartnerPreference> {
    const res = await apiClient.get<PartnerPreference>('/preferences/me/');
    return res.data;
  },

  async updateMyPreferences(payload: Partial<PartnerPreference>): Promise<PartnerPreference> {
    const res = await apiClient.patch<PartnerPreference>('/preferences/me/', payload);
    return res.data;
  },
};
