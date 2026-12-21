import { apiClient } from './apiClient';
import type { PaginatedMatchesResponse, SearchFilters } from '../types/api';

export const matchService = {
  async getRecommended(page = 1, pageSize = 12): Promise<PaginatedMatchesResponse> {
    const res = await apiClient.get<PaginatedMatchesResponse>('/matches/recommended/', {
      params: { page, page_size: pageSize },
    });
    return res.data;
  },

  async searchProfiles(filters: SearchFilters): Promise<PaginatedMatchesResponse> {
    const cleanParams: Record<string, string | number> = {};
    for (const [k, v] of Object.entries(filters)) {
      if (v !== undefined && v !== null && String(v).trim() !== '') {
        cleanParams[k] = v;
      }
    }
    const res = await apiClient.get<PaginatedMatchesResponse>('/matches/search/', {
      params: cleanParams,
    });
    return res.data;
  },
};
