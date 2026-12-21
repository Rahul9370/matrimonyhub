export type Gender = 'MALE' | 'FEMALE' | 'OTHER';
export type ProfileFor = 'SELF' | 'SON' | 'DAUGHTER' | 'SIBLING' | 'OTHER';
export type UserRole = 'USER' | 'ADMIN';
export type AccountStatus = 'ACTIVE' | 'SUSPENDED' | 'DEACTIVATED';

export type MaritalStatus = 'NEVER_MARRIED' | 'DIVORCED' | 'WIDOWED' | 'AWAITING_DIVORCE';
export type Diet = 'VEGETARIAN' | 'EGGETARIAN' | 'NON_VEGETARIAN' | 'JAIN' | 'VEGAN' | 'OTHER';
export type LifestyleChoice = 'NO' | 'OCCASIONALLY' | 'YES' | 'PREFER_NOT_TO_SAY';
export type FamilyType = 'NUCLEAR' | 'JOINT' | 'OTHER';
export type FamilyValues = 'TRADITIONAL' | 'MODERATE' | 'LIBERAL';
export type ProfileVisibility = 'REGISTERED_USERS' | 'MATCHES_ONLY' | 'HIDDEN';
export type PhotoVisibility = 'REGISTERED_USERS' | 'ACCEPTED_INTERESTS' | 'HIDDEN';
export type ContactVisibility = 'ACCEPTED_INTERESTS' | 'HIDDEN';
export type ModerationStatus = 'PENDING' | 'APPROVED' | 'REJECTED';

export type InterestStatus = 'PENDING' | 'ACCEPTED' | 'REJECTED' | 'CANCELLED';
export type ReportReason =
  | 'FAKE_PROFILE'
  | 'HARASSMENT'
  | 'INAPPROPRIATE_CONTENT'
  | 'SCAM_OR_FINANCIAL'
  | 'UNDERAGE_CONCERN'
  | 'OTHER';
export type ReportStatus = 'OPEN' | 'UNDER_REVIEW' | 'RESOLVED' | 'DISMISSED';

export interface UserSummary {
  id: string;
  email: string;
  mobile_number: string;
  full_name: string;
  date_of_birth: string;
  age: number;
  gender: Gender;
  profile_for: ProfileFor;
  role: UserRole;
  account_status: AccountStatus;
  minimum_marriageable_age: number;
  meets_marriageable_age: boolean;
  profile_id: string | null;
  created_at: string;
}

export interface AuthResponse {
  access_token: string;
  user: UserSummary;
}

export interface RegisterPayload {
  full_name: string;
  email: string;
  mobile_number: string;
  password: string;
  date_of_birth: string;
  gender: Gender;
  profile_for: ProfileFor;
  terms_accepted: boolean;
}

export interface LoginPayload {
  identifier: string;
  password: string;
}

export interface ProfilePhoto {
  id: string;
  is_primary: boolean;
  moderation_status: ModerationStatus;
  image_url: string;
  created_at: string;
}

export interface MyProfile {
  id: string;
  full_name: string;
  gender: Gender;
  age: number;
  profile_for: ProfileFor;
  meets_marriageable_age: boolean;
  minimum_marriageable_age: number;
  completion_percentage: number;
  headline: string;
  about_me: string;
  marital_status: MaritalStatus;
  height_cm: number | null;
  mother_tongue: string;
  religion: string;
  community: string;
  show_community_details: boolean;
  highest_education: string;
  education_details: string;
  occupation: string;
  employer_name: string;
  annual_income_range: string;
  family_type: FamilyType;
  father_occupation: string;
  mother_occupation: string;
  siblings_count: number;
  family_values: FamilyValues;
  family_location: string;
  city: string;
  state: string;
  country: string;
  diet: Diet;
  smoking: LifestyleChoice;
  drinking: LifestyleChoice;
  hobbies: string;
  horoscope_enabled: boolean;
  rashi: string;
  nakshatra: string;
  birth_time: string;
  birth_place: string;
  profile_visibility: ProfileVisibility;
  photo_visibility: PhotoVisibility;
  contact_visibility: ContactVisibility;
  moderation_status: ModerationStatus;
  moderation_notes: string;
  is_published: boolean;
  photos: ProfilePhoto[];
  created_at: string;
  updated_at: string;
}

export interface PublicProfileCard {
  id: string;
  full_name: string;
  gender: Gender;
  age: number;
  profile_for: ProfileFor;
  headline: string;
  marital_status: MaritalStatus;
  height_cm: number | null;
  mother_tongue: string;
  religion: string | null;
  community: string | null;
  highest_education: string;
  occupation: string;
  city: string;
  state: string;
  country: string;
  diet: Diet;
  primary_photo_url: string | null;
  compatibility_score: number | null;
  match_reasons: string[];
}

export interface ContactDetails {
  visible: boolean;
  email?: string;
  mobile_number?: string;
  reason?: string;
}

export interface InteractionState {
  interest_id: string | null;
  interest_status: InterestStatus | null;
  interest_direction: 'SENT' | 'RECEIVED' | null;
  is_shortlisted: boolean;
  is_blocked: boolean;
  can_message: boolean;
}

export interface HoroscopeInfo {
  rashi: string;
  nakshatra: string;
  birth_time: string;
  birth_place: string;
}

export interface PartnerPreferenceSummary {
  min_age: number;
  max_age: number;
  min_height_cm: number;
  max_height_cm: number;
  preferred_locations: string[];
  preferred_educations: string[];
  preferred_occupations: string[];
  preferred_diets: string[];
}

export interface ProfileDetail {
  id: string;
  user_id: string;
  full_name: string;
  gender: Gender;
  age: number;
  profile_for: ProfileFor;
  headline: string;
  about_me: string;
  marital_status: MaritalStatus;
  height_cm: number | null;
  mother_tongue: string;
  religion: string | null;
  community: string | null;
  show_community_details: boolean;
  highest_education: string;
  education_details: string;
  occupation: string;
  employer_name: string;
  annual_income_range: string;
  family_type: FamilyType;
  father_occupation: string;
  mother_occupation: string;
  siblings_count: number;
  family_values: FamilyValues;
  family_location: string;
  city: string;
  state: string;
  country: string;
  diet: Diet;
  smoking: LifestyleChoice;
  drinking: LifestyleChoice;
  hobbies: string;
  horoscope: HoroscopeInfo | null;
  photos: ProfilePhoto[];
  contact_details: ContactDetails;
  partner_preferences: PartnerPreferenceSummary | null;
  interaction_state: InteractionState | null;
  photo_visibility: PhotoVisibility;
  contact_visibility: ContactVisibility;
  profile_visibility: ProfileVisibility;
}

export interface PartnerPreference {
  id: string;
  min_age: number;
  max_age: number;
  min_height_cm: number;
  max_height_cm: number;
  preferred_marital_statuses: string[];
  preferred_locations: string[];
  preferred_educations: string[];
  preferred_occupations: string[];
  preferred_diets: string[];
  preferred_religions: string[];
  preferred_communities: string[];
  updated_at: string;
}

export interface PaginatedMatchesResponse {
  count: number;
  next: string | null;
  previous: string | null;
  formula?: string;
  weights?: Record<string, number>;
  disclaimer: string;
  results: PublicProfileCard[];
}

export interface SearchFilters {
  q?: string;
  gender?: string;
  min_age?: string;
  max_age?: string;
  location?: string;
  education?: string;
  occupation?: string;
  min_height?: string;
  max_height?: string;
  income_range?: string;
  marital_status?: string;
  diet?: string;
  community?: string;
  profile_status?: string;
  sort?: string;
  page?: number;
}

export interface Interest {
  id: string;
  sender: string;
  receiver: string;
  status: InterestStatus;
  message: string;
  responded_at: string | null;
  created_at: string;
  updated_at: string;
  sender_profile: PublicProfileCard | null;
  receiver_profile: PublicProfileCard | null;
}

export interface ShortlistedProfile {
  id: string;
  target_profile: string;
  note: string;
  created_at: string;
  profile: PublicProfileCard;
}

export interface BlockedProfile {
  id: string;
  blocked_user: string;
  blocked_name: string;
  blocked_profile_id: string | null;
  reason: string;
  created_at: string;
}

export interface ConversationOtherUser {
  id: string;
  full_name: string;
  profile_id: string | null;
  profile_card: PublicProfileCard | null;
}

export interface Conversation {
  id: string;
  other_user: ConversationOtherUser;
  last_message: {
    id: string;
    body: string;
    sender_id: string;
    created_at: string;
  } | null;
  unread_count: number;
  updated_at: string;
}

export interface Message {
  id: string;
  conversation: string;
  sender: string;
  sender_name: string;
  is_mine: boolean;
  body: string;
  is_read: boolean;
  created_at: string;
}

export interface NotificationItem {
  id: string;
  notification_type: string;
  title: string;
  body: string;
  target_url: string;
  is_read: boolean;
  created_at: string;
}

export interface NotificationListResponse {
  unread_count: number;
  results: NotificationItem[];
}

export interface AdminUser {
  id: string;
  email: string;
  mobile_number: string;
  full_name: string;
  gender: Gender;
  profile_for: ProfileFor;
  role: UserRole;
  account_status: AccountStatus;
  is_active: boolean;
  profile_id: string | null;
  profile_status: {
    is_published: boolean;
    moderation_status: ModerationStatus;
  } | null;
  created_at: string;
}

export interface AdminStats {
  total_users: number;
  active_profiles: number;
  pending_approvals: number;
  suspended_accounts: number;
  open_reports: number;
  registrations_last_7_days: number;
  recent_registrations: AdminUser[];
}

export interface AdminProfileModeration {
  id: string;
  full_name: string;
  email: string;
  age: number;
  gender: Gender;
  headline: string;
  city: string;
  state: string;
  highest_education: string;
  occupation: string;
  is_published: boolean;
  moderation_status: ModerationStatus;
  moderation_notes: string;
  updated_at: string;
}

export interface AdminReport {
  id: string;
  reporter: string;
  reporter_name: string;
  reported_user: string;
  reported_name: string;
  reported_user_status: AccountStatus;
  reported_profile_id: string | null;
  reason: ReportReason;
  details: string;
  status: ReportStatus;
  resolution_notes: string;
  created_at: string;
  updated_at: string;
}

export interface AdminAuditLog {
  id: string;
  actor_email: string;
  action: string;
  target_type: string;
  target_id: string;
  metadata: Record<string, unknown>;
  ip_address: string | null;
  created_at: string;
}
