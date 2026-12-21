import type {
  Diet,
  FamilyType,
  FamilyValues,
  Gender,
  LifestyleChoice,
  MaritalStatus,
  ProfileFor,
} from '../types/api';

export const APP_BRAND_NAME = import.meta.env.VITE_APP_NAME || 'MatrimonyHub';

export function formatHeightCm(cm: number | null | undefined): string {
  if (!cm) return 'Not specified';
  const totalInches = Math.round(cm / 2.54);
  const feet = Math.floor(totalInches / 12);
  const inches = totalInches % 12;
  return `${feet}'${inches}" (${cm} cm)`;
}

export function getInitials(name: string): string {
  const parts = (name || '').trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'MH';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

const MARITAL_LABELS: Record<MaritalStatus, string> = {
  NEVER_MARRIED: 'Never Married',
  DIVORCED: 'Divorced',
  WIDOWED: 'Widowed',
  AWAITING_DIVORCE: 'Awaiting Divorce',
};

const DIET_LABELS: Record<Diet, string> = {
  VEGETARIAN: 'Vegetarian',
  EGGETARIAN: 'Eggetarian',
  NON_VEGETARIAN: 'Non-Vegetarian',
  JAIN: 'Jain',
  VEGAN: 'Vegan',
  OTHER: 'Other',
};

const LIFESTYLE_LABELS: Record<LifestyleChoice, string> = {
  NO: 'No',
  OCCASIONALLY: 'Occasionally',
  YES: 'Yes',
  PREFER_NOT_TO_SAY: 'Prefer not to say',
};

const FAMILY_TYPE_LABELS: Record<FamilyType, string> = {
  NUCLEAR: 'Nuclear Family',
  JOINT: 'Joint Family',
  OTHER: 'Other',
};

const FAMILY_VALUES_LABELS: Record<FamilyValues, string> = {
  TRADITIONAL: 'Traditional',
  MODERATE: 'Moderate',
  LIBERAL: 'Liberal',
};

const GENDER_LABELS: Record<Gender, string> = {
  MALE: 'Male',
  FEMALE: 'Female',
  OTHER: 'Other',
};

const PROFILE_FOR_LABELS: Record<ProfileFor, string> = {
  SELF: 'Self',
  SON: 'Son',
  DAUGHTER: 'Daughter',
  SIBLING: 'Sibling',
  OTHER: 'Relative / Friend',
};

export const formatMaritalStatus = (v?: MaritalStatus | string | null) =>
  (v && MARITAL_LABELS[v as MaritalStatus]) || v || 'Not specified';

export const formatDiet = (v?: Diet | string | null) =>
  (v && DIET_LABELS[v as Diet]) || v || 'Not specified';

export const formatLifestyle = (v?: LifestyleChoice | string | null) =>
  (v && LIFESTYLE_LABELS[v as LifestyleChoice]) || v || 'Not specified';

export const formatFamilyType = (v?: FamilyType | string | null) =>
  (v && FAMILY_TYPE_LABELS[v as FamilyType]) || v || 'Not specified';

export const formatFamilyValues = (v?: FamilyValues | string | null) =>
  (v && FAMILY_VALUES_LABELS[v as FamilyValues]) || v || 'Not specified';

export const formatGender = (v?: Gender | string | null) =>
  (v && GENDER_LABELS[v as Gender]) || v || 'Not specified';

export const formatProfileFor = (v?: ProfileFor | string | null) =>
  (v && PROFILE_FOR_LABELS[v as ProfileFor]) || v || 'Self';

export function formatRelativeDate(iso: string): string {
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return '';
  const diffMs = Date.now() - dt.getTime();
  const diffMins = Math.floor(diffMs / 60000);
  if (diffMins < 1) return 'Just now';
  if (diffMins < 60) return `${diffMins}m ago`;
  const diffHours = Math.floor(diffMins / 60);
  if (diffHours < 24) return `${diffHours}h ago`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays < 7) return `${diffDays}d ago`;
  return dt.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}

export function normalizeApiMediaPath(url: string): string {
  if (!url) return '';
  if (url.startsWith('/api/v1/')) {
    return url.slice('/api/v1'.length);
  }
  return url;
}
