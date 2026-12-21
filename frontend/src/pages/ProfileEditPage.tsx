import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Camera, Check, Lock, Star, Trash2, Upload } from 'lucide-react';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { LoadingSpinner } from '../components/LoadingSpinner';
import { ProtectedImage } from '../components/ProtectedImage';
import { useToast } from '../hooks/useToast';
import { extractApiErrorMessage, extractFieldErrors } from '../services/apiClient';
import { profileService } from '../services/profileService';
import type {
  ContactVisibility,
  Diet,
  FamilyType,
  FamilyValues,
  LifestyleChoice,
  MaritalStatus,
  MyProfile,
  PhotoVisibility,
  ProfileVisibility,
} from '../types/api';

type ProfileTab = 'personal' | 'career' | 'family' | 'lifestyle' | 'privacy';

export const ProfileEditPage: React.FC = () => {
  const { showToast } = useToast();

  const [profile, setProfile] = useState<MyProfile | null>(null);
  const [activeTab, setActiveTab] = useState<ProfileTab>('personal');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [error, setError] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [photoToDelete, setPhotoToDelete] = useState<string | null>(null);
  const [deletingPhoto, setDeletingPhoto] = useState(false);

  const loadProfile = useCallback(async () => {
    setLoading(true);
    try {
      const data = await profileService.getMyProfile();
      setProfile(data);
    } catch (err) {
      showToast(extractApiErrorMessage(err, 'Unable to load profile.'), 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadProfile();
  }, [loadProfile]);

  const updateField = <K extends keyof MyProfile>(key: K, value: MyProfile[K]) => {
    setProfile((prev) => (prev ? { ...prev, [key]: value } : prev));
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile) return;
    setError('');
    setFieldErrors({});
    setSaving(true);
    try {
      const updated = await profileService.updateMyProfile({
        headline: profile.headline,
        about_me: profile.about_me,
        marital_status: profile.marital_status,
        height_cm: profile.height_cm,
        mother_tongue: profile.mother_tongue,
        religion: profile.religion,
        community: profile.community,
        show_community_details: profile.show_community_details,
        highest_education: profile.highest_education,
        education_details: profile.education_details,
        occupation: profile.occupation,
        employer_name: profile.employer_name,
        annual_income_range: profile.annual_income_range,
        family_type: profile.family_type,
        father_occupation: profile.father_occupation,
        mother_occupation: profile.mother_occupation,
        siblings_count: profile.siblings_count,
        family_values: profile.family_values,
        family_location: profile.family_location,
        city: profile.city,
        state: profile.state,
        country: profile.country,
        diet: profile.diet,
        smoking: profile.smoking,
        drinking: profile.drinking,
        hobbies: profile.hobbies,
        horoscope_enabled: profile.horoscope_enabled,
        rashi: profile.rashi,
        nakshatra: profile.nakshatra,
        birth_time: profile.birth_time,
        birth_place: profile.birth_place,
        profile_visibility: profile.profile_visibility,
        photo_visibility: profile.photo_visibility,
        contact_visibility: profile.contact_visibility,
        is_published: profile.is_published,
      });
      setProfile(updated);
      showToast('Profile saved successfully.', 'success');
    } catch (err) {
      setFieldErrors(extractFieldErrors(err));
      setError(extractApiErrorMessage(err, 'Unable to save profile changes.'));
    } finally {
      setSaving(false);
    }
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingPhoto(true);
    try {
      const created = await profileService.uploadPhoto(file, !profile?.photos.length);
      setProfile((prev) => {
        if (!prev) return prev;
        const nextPhotos = created.is_primary
          ? [created, ...prev.photos.map((p) => ({ ...p, is_primary: false }))]
          : [...prev.photos, created];
        return { ...prev, photos: nextPhotos };
      });
      showToast('Photo uploaded and sanitized.', 'success');
    } catch (err) {
      showToast(extractApiErrorMessage(err, 'Unable to upload photo.'), 'error');
    } finally {
      setUploadingPhoto(false);
      e.target.value = '';
    }
  };

  const handleSetPrimary = async (photoId: string) => {
    try {
      await profileService.setPrimaryPhoto(photoId);
      setProfile((prev) =>
        prev
          ? {
              ...prev,
              photos: prev.photos.map((p) => ({ ...p, is_primary: p.id === photoId })),
            }
          : prev,
      );
      showToast('Primary photo updated.', 'success');
    } catch (err) {
      showToast(extractApiErrorMessage(err), 'error');
    }
  };

  const handleDeletePhoto = async () => {
    if (!photoToDelete) return;
    setDeletingPhoto(true);
    try {
      await profileService.deletePhoto(photoToDelete);
      const removedId = photoToDelete;
      setPhotoToDelete(null);
      setProfile((prev) => {
        if (!prev) return prev;
        const remaining = prev.photos.filter((p) => p.id !== removedId);
        if (remaining.length > 0 && !remaining.some((p) => p.is_primary)) {
          remaining[0] = { ...remaining[0], is_primary: true };
        }
        return { ...prev, photos: remaining };
      });
      showToast('Photo removed.', 'info');
    } catch (err) {
      showToast(extractApiErrorMessage(err), 'error');
    } finally {
      setDeletingPhoto(false);
    }
  };

  if (loading || !profile) {
    return (
      <div className="container page-section">
        <LoadingSpinner label="Loading your matrimonial profile..." />
      </div>
    );
  }

  return (
    <div className="container page-section">
      <div className="page-header">
        <div>
          <h1>Edit Matrimonial Profile &amp; Privacy</h1>
          <p className="page-subtitle">
            {profile.full_name} • Completion {profile.completion_percentage}% •{' '}
            {profile.is_published ? 'Published' : 'Draft'}
          </p>
        </div>
        <div style={{ display: 'flex', gap: '0.6rem' }}>
          <Link to={`/profiles/${profile.id}`} className="btn btn-secondary">
            Preview Profile
          </Link>
          <Link to="/preferences" className="btn btn-secondary">
            Partner Preferences
          </Link>
        </div>
      </div>

      {profile.moderation_notes && (
        <div className="alert alert-warning">
          <strong>Moderator Note ({profile.moderation_status}):</strong> {profile.moderation_notes}
        </div>
      )}

      {error && (
        <div className="alert alert-error" role="alert">
          {error}
        </div>
      )}

      <div className="tab-bar" role="tablist" aria-label="Profile sections">
        {[
          { id: 'personal', label: '1. Personal & Community' },
          { id: 'career', label: '2. Education & Career' },
          { id: 'family', label: '3. Family & Location' },
          { id: 'lifestyle', label: '4. Lifestyle & Horoscope' },
          { id: 'privacy', label: '5. Photos, Privacy & Publish' },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={activeTab === tab.id}
            className={`tab-btn ${activeTab === tab.id ? 'active' : ''}`}
            onClick={() => setActiveTab(tab.id as ProfileTab)}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <form onSubmit={handleSaveProfile} className="card">
        <div className="card-body">
          {activeTab === 'personal' && (
            <div>
              <div className="form-group">
                <label className="form-label" htmlFor="prof-headline">Profile Headline</label>
                <input
                  id="prof-headline"
                  type="text"
                  maxLength={160}
                  className="form-input"
                  placeholder="e.g., Architect in Bengaluru who loves classical music and travel"
                  value={profile.headline}
                  onChange={(e) => updateField('headline', e.target.value)}
                />
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="prof-about">About Me / Family Introduction</label>
                <textarea
                  id="prof-about"
                  className="form-textarea"
                  placeholder="Share values, personality, interests, and what you look for in a partner..."
                  value={profile.about_me}
                  onChange={(e) => updateField('about_me', e.target.value)}
                />
              </div>

              <div className="form-grid-3">
                <div className="form-group">
                  <label className="form-label" htmlFor="prof-marital">Marital Status</label>
                  <select
                    id="prof-marital"
                    className="form-select"
                    value={profile.marital_status}
                    onChange={(e) => updateField('marital_status', e.target.value as MaritalStatus)}
                  >
                    <option value="NEVER_MARRIED">Never Married</option>
                    <option value="DIVORCED">Divorced</option>
                    <option value="WIDOWED">Widowed</option>
                    <option value="AWAITING_DIVORCE">Awaiting Divorce</option>
                  </select>
                </div>

                <div className="form-group">
                  <label className="form-label" htmlFor="prof-height">Height (cm)</label>
                  <input
                    id="prof-height"
                    type="number"
                    min={120}
                    max={220}
                    className="form-input"
                    placeholder="e.g., 168"
                    value={profile.height_cm ?? ''}
                    onChange={(e) =>
                      updateField('height_cm', e.target.value ? Number(e.target.value) : null)
                    }
                  />
                  {fieldErrors.height_cm && <span className="field-error">{fieldErrors.height_cm}</span>}
                </div>

                <div className="form-group">
                  <label className="form-label" htmlFor="prof-tongue">Mother Tongue</label>
                  <input
                    id="prof-tongue"
                    type="text"
                    className="form-input"
                    placeholder="e.g., Marathi, Tamil, Hindi"
                    value={profile.mother_tongue}
                    onChange={(e) => updateField('mother_tongue', e.target.value)}
                  />
                </div>
              </div>

              <div className="form-grid-2">
                <div className="form-group">
                  <label className="form-label" htmlFor="prof-religion">Religion (Optional)</label>
                  <input
                    id="prof-religion"
                    type="text"
                    className="form-input"
                    value={profile.religion}
                    onChange={(e) => updateField('religion', e.target.value)}
                  />
                </div>
                <div className="form-group">
                  <label className="form-label" htmlFor="prof-community">Community / Caste (Optional)</label>
                  <input
                    id="prof-community"
                    type="text"
                    className="form-input"
                    value={profile.community}
                    onChange={(e) => updateField('community', e.target.value)}
                  />
                </div>
              </div>

              <label className="checkbox-row" htmlFor="prof-show-comm">
                <input
                  id="prof-show-comm"
                  type="checkbox"
                  checked={profile.show_community_details}
                  onChange={(e) => updateField('show_community_details', e.target.checked)}
                />
                <span>Display optional religion/community details on my profile and in community search</span>
              </label>
            </div>
          )}

          {activeTab === 'career' && (
            <div>
              <div className="form-grid-2">
                <div className="form-group">
                  <label className="form-label" htmlFor="prof-edu">Highest Education *</label>
                  <input
                    id="prof-edu"
                    type="text"
                    className="form-input"
                    placeholder="e.g., B.Tech, MBA, MD, M.Arch"
                    value={profile.highest_education}
                    onChange={(e) => updateField('highest_education', e.target.value)}
                  />
                </div>
                <div className="form-group">
                  <label className="form-label" htmlFor="prof-edu-details">College / Degree Details</label>
                  <input
                    id="prof-edu-details"
                    type="text"
                    className="form-input"
                    placeholder="e.g., COEP Pune & XLRI"
                    value={profile.education_details}
                    onChange={(e) => updateField('education_details', e.target.value)}
                  />
                </div>
              </div>

              <div className="form-grid-3">
                <div className="form-group">
                  <label className="form-label" htmlFor="prof-occ">Occupation *</label>
                  <input
                    id="prof-occ"
                    type="text"
                    className="form-input"
                    placeholder="e.g., Product Manager"
                    value={profile.occupation}
                    onChange={(e) => updateField('occupation', e.target.value)}
                  />
                </div>
                <div className="form-group">
                  <label className="form-label" htmlFor="prof-employer">Organization / Employer</label>
                  <input
                    id="prof-employer"
                    type="text"
                    className="form-input"
                    value={profile.employer_name}
                    onChange={(e) => updateField('employer_name', e.target.value)}
                  />
                </div>
                <div className="form-group">
                  <label className="form-label" htmlFor="prof-income">Annual Income Range</label>
                  <input
                    id="prof-income"
                    type="text"
                    className="form-input"
                    placeholder="e.g., 18-25 LPA"
                    value={profile.annual_income_range}
                    onChange={(e) => updateField('annual_income_range', e.target.value)}
                  />
                </div>
              </div>
            </div>
          )}

          {activeTab === 'family' && (
            <div>
              <div className="form-grid-3">
                <div className="form-group">
                  <label className="form-label" htmlFor="prof-city">Current City *</label>
                  <input
                    id="prof-city"
                    type="text"
                    className="form-input"
                    placeholder="e.g., Bengaluru"
                    value={profile.city}
                    onChange={(e) => updateField('city', e.target.value)}
                  />
                </div>
                <div className="form-group">
                  <label className="form-label" htmlFor="prof-state">State</label>
                  <input
                    id="prof-state"
                    type="text"
                    className="form-input"
                    placeholder="e.g., Karnataka"
                    value={profile.state}
                    onChange={(e) => updateField('state', e.target.value)}
                  />
                </div>
                <div className="form-group">
                  <label className="form-label" htmlFor="prof-country">Country</label>
                  <input
                    id="prof-country"
                    type="text"
                    className="form-input"
                    value={profile.country}
                    onChange={(e) => updateField('country', e.target.value)}
                  />
                </div>
              </div>

              <div className="form-grid-3">
                <div className="form-group">
                  <label className="form-label" htmlFor="prof-family-type">Family Type</label>
                  <select
                    id="prof-family-type"
                    className="form-select"
                    value={profile.family_type}
                    onChange={(e) => updateField('family_type', e.target.value as FamilyType)}
                  >
                    <option value="NUCLEAR">Nuclear</option>
                    <option value="JOINT">Joint</option>
                    <option value="OTHER">Other</option>
                  </select>
                </div>
                <div className="form-group">
                  <label className="form-label" htmlFor="prof-family-values">Family Values</label>
                  <select
                    id="prof-family-values"
                    className="form-select"
                    value={profile.family_values}
                    onChange={(e) => updateField('family_values', e.target.value as FamilyValues)}
                  >
                    <option value="TRADITIONAL">Traditional</option>
                    <option value="MODERATE">Moderate</option>
                    <option value="LIBERAL">Liberal</option>
                  </select>
                </div>
                <div className="form-group">
                  <label className="form-label" htmlFor="prof-siblings">Siblings Count</label>
                  <input
                    id="prof-siblings"
                    type="number"
                    min={0}
                    max={15}
                    className="form-input"
                    value={profile.siblings_count}
                    onChange={(e) => updateField('siblings_count', Number(e.target.value || 0))}
                  />
                </div>
              </div>

              <div className="form-grid-3">
                <div className="form-group">
                  <label className="form-label" htmlFor="prof-father">Father&apos;s Occupation</label>
                  <input
                    id="prof-father"
                    type="text"
                    className="form-input"
                    value={profile.father_occupation}
                    onChange={(e) => updateField('father_occupation', e.target.value)}
                  />
                </div>
                <div className="form-group">
                  <label className="form-label" htmlFor="prof-mother">Mother&apos;s Occupation</label>
                  <input
                    id="prof-mother"
                    type="text"
                    className="form-input"
                    value={profile.mother_occupation}
                    onChange={(e) => updateField('mother_occupation', e.target.value)}
                  />
                </div>
                <div className="form-group">
                  <label className="form-label" htmlFor="prof-family-loc">Family Hometown / Base</label>
                  <input
                    id="prof-family-loc"
                    type="text"
                    className="form-input"
                    value={profile.family_location}
                    onChange={(e) => updateField('family_location', e.target.value)}
                  />
                </div>
              </div>
            </div>
          )}

          {activeTab === 'lifestyle' && (
            <div>
              <div className="form-grid-3">
                <div className="form-group">
                  <label className="form-label" htmlFor="prof-diet">Dietary Preference</label>
                  <select
                    id="prof-diet"
                    className="form-select"
                    value={profile.diet}
                    onChange={(e) => updateField('diet', e.target.value as Diet)}
                  >
                    <option value="VEGETARIAN">Vegetarian</option>
                    <option value="EGGETARIAN">Eggetarian</option>
                    <option value="NON_VEGETARIAN">Non-Vegetarian</option>
                    <option value="JAIN">Jain</option>
                    <option value="VEGAN">Vegan</option>
                    <option value="OTHER">Other</option>
                  </select>
                </div>
                <div className="form-group">
                  <label className="form-label" htmlFor="prof-smoking">Smoking</label>
                  <select
                    id="prof-smoking"
                    className="form-select"
                    value={profile.smoking}
                    onChange={(e) => updateField('smoking', e.target.value as LifestyleChoice)}
                  >
                    <option value="NO">No</option>
                    <option value="OCCASIONALLY">Occasionally</option>
                    <option value="YES">Yes</option>
                    <option value="PREFER_NOT_TO_SAY">Prefer not to say</option>
                  </select>
                </div>
                <div className="form-group">
                  <label className="form-label" htmlFor="prof-drinking">Drinking</label>
                  <select
                    id="prof-drinking"
                    className="form-select"
                    value={profile.drinking}
                    onChange={(e) => updateField('drinking', e.target.value as LifestyleChoice)}
                  >
                    <option value="NO">No</option>
                    <option value="OCCASIONALLY">Occasionally</option>
                    <option value="YES">Yes</option>
                    <option value="PREFER_NOT_TO_SAY">Prefer not to say</option>
                  </select>
                </div>
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="prof-hobbies">Hobbies &amp; Interests</label>
                <input
                  id="prof-hobbies"
                  type="text"
                  className="form-input"
                  placeholder="e.g., Classical music, trekking, reading, cooking"
                  value={profile.hobbies}
                  onChange={(e) => updateField('hobbies', e.target.value)}
                />
              </div>

              <div style={{ marginTop: '1.25rem', paddingTop: '1rem', borderTop: '1px solid var(--color-border)' }}>
                <label className="checkbox-row" htmlFor="prof-horoscope-enabled" style={{ marginBottom: '1rem' }}>
                  <input
                    id="prof-horoscope-enabled"
                    type="checkbox"
                    checked={profile.horoscope_enabled}
                    onChange={(e) => updateField('horoscope_enabled', e.target.checked)}
                  />
                  <span>Include optional horoscope details on my profile</span>
                </label>

                {profile.horoscope_enabled && (
                  <div className="form-grid-2">
                    <div className="form-group">
                      <label className="form-label" htmlFor="prof-rashi">Rashi</label>
                      <input
                        id="prof-rashi"
                        type="text"
                        className="form-input"
                        value={profile.rashi}
                        onChange={(e) => updateField('rashi', e.target.value)}
                      />
                    </div>
                    <div className="form-group">
                      <label className="form-label" htmlFor="prof-nakshatra">Nakshatra</label>
                      <input
                        id="prof-nakshatra"
                        type="text"
                        className="form-input"
                        value={profile.nakshatra}
                        onChange={(e) => updateField('nakshatra', e.target.value)}
                      />
                    </div>
                    <div className="form-group">
                      <label className="form-label" htmlFor="prof-birth-time">Birth Time</label>
                      <input
                        id="prof-birth-time"
                        type="text"
                        className="form-input"
                        placeholder="e.g., 08:45 AM"
                        value={profile.birth_time}
                        onChange={(e) => updateField('birth_time', e.target.value)}
                      />
                    </div>
                    <div className="form-group">
                      <label className="form-label" htmlFor="prof-birth-place">Birth Place</label>
                      <input
                        id="prof-birth-place"
                        type="text"
                        className="form-input"
                        value={profile.birth_place}
                        onChange={(e) => updateField('birth_place', e.target.value)}
                      />
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {activeTab === 'privacy' && (
            <div>
              {/* Photo Management */}
              <div style={{ marginBottom: '2rem' }}>
                <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '0.75rem', marginBottom: '0.85rem' }}>
                  <div>
                    <h2 style={{ fontSize: '1.2rem', margin: 0 }}>
                      <Camera size={17} style={{ verticalAlign: 'text-bottom', marginRight: '0.4rem' }} />
                      Profile Photographs ({profile.photos.length}/5)
                    </h2>
                    <p className="form-hint" style={{ margin: 0 }}>
                      JPG, PNG, or WEBP up to 5 MB. EXIF metadata is stripped automatically.
                    </p>
                  </div>

                  <label className="btn btn-secondary btn-sm" style={{ cursor: uploadingPhoto ? 'wait' : 'pointer' }}>
                    <Upload size={15} />
                    <span>{uploadingPhoto ? 'Uploading...' : 'Upload Photo'}</span>
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      onChange={handlePhotoUpload}
                      disabled={uploadingPhoto || profile.photos.length >= 5}
                      className="sr-only"
                    />
                  </label>
                </div>

                {profile.photos.length === 0 ? (
                  <p className="form-hint">No photos uploaded yet. Upload a portrait photo to improve trust.</p>
                ) : (
                  <div className="photo-gallery-grid">
                    {profile.photos.map((photo) => (
                      <div key={photo.id} className="photo-tile">
                        <div className="photo-tile-img">
                          <ProtectedImage
                            src={photo.image_url}
                            alt="Uploaded profile photograph"
                            fallbackName={profile.full_name}
                          />
                        </div>
                        <div className="photo-tile-actions">
                          {photo.is_primary ? (
                            <span className="badge badge-primary">
                              <Star size={12} /> Primary
                            </span>
                          ) : (
                            <button
                              type="button"
                              className="btn btn-ghost btn-sm"
                              onClick={() => handleSetPrimary(photo.id)}
                            >
                              Set Primary
                            </button>
                          )}
                          <button
                            type="button"
                            className="btn btn-ghost btn-sm"
                            style={{ color: 'var(--color-danger)' }}
                            onClick={() => setPhotoToDelete(photo.id)}
                            aria-label="Delete photo"
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Privacy Controls */}
              <div style={{ paddingTop: '1.25rem', borderTop: '1px solid var(--color-border)' }}>
                <h2 style={{ fontSize: '1.2rem', marginBottom: '0.9rem' }}>
                  <Lock size={17} style={{ verticalAlign: 'text-bottom', marginRight: '0.4rem' }} />
                  Privacy &amp; Visibility Controls
                </h2>

                <div className="form-grid-3">
                  <div className="form-group">
                    <label className="form-label" htmlFor="prof-vis">Profile Visibility</label>
                    <select
                      id="prof-vis"
                      className="form-select"
                      value={profile.profile_visibility}
                      onChange={(e) => updateField('profile_visibility', e.target.value as ProfileVisibility)}
                    >
                      <option value="REGISTERED_USERS">Registered Members</option>
                      <option value="MATCHES_ONLY">Compatible Matches Only</option>
                      <option value="HIDDEN">Hidden</option>
                    </select>
                  </div>

                  <div className="form-group">
                    <label className="form-label" htmlFor="prof-photo-vis">Photo Visibility</label>
                    <select
                      id="prof-photo-vis"
                      className="form-select"
                      value={profile.photo_visibility}
                      onChange={(e) => updateField('photo_visibility', e.target.value as PhotoVisibility)}
                    >
                      <option value="REGISTERED_USERS">Registered Members</option>
                      <option value="ACCEPTED_INTERESTS">Accepted Interests Only</option>
                      <option value="HIDDEN">Hidden</option>
                    </select>
                  </div>

                  <div className="form-group">
                    <label className="form-label" htmlFor="prof-contact-vis">Contact Visibility</label>
                    <select
                      id="prof-contact-vis"
                      className="form-select"
                      value={profile.contact_visibility}
                      onChange={(e) => updateField('contact_visibility', e.target.value as ContactVisibility)}
                    >
                      <option value="ACCEPTED_INTERESTS">Accepted Interests Only</option>
                      <option value="HIDDEN">Always Hidden</option>
                    </select>
                  </div>
                </div>
              </div>

              {/* Publication */}
              <div
                style={{
                  marginTop: '1.25rem',
                  padding: '1rem 1.15rem',
                  borderRadius: 'var(--radius-md)',
                  background: 'var(--color-surface-warm)',
                  border: '1px solid var(--color-border)',
                }}
              >
                <label className="checkbox-row" htmlFor="prof-publish">
                  <input
                    id="prof-publish"
                    type="checkbox"
                    checked={profile.is_published}
                    onChange={(e) => updateField('is_published', e.target.checked)}
                  />
                  <span>
                    <strong>Publish my matrimonial profile</strong> (requires city, highest education, occupation, and
                    meeting minimum marriageable age of {profile.minimum_marriageable_age} years).
                  </span>
                </label>
                {fieldErrors.is_published && (
                  <div className="field-error" style={{ marginTop: '0.45rem' }}>
                    {fieldErrors.is_published}
                  </div>
                )}
              </div>
            </div>
          )}

          <div
            style={{
              marginTop: '1.5rem',
              paddingTop: '1.1rem',
              borderTop: '1px solid var(--color-border)',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: '0.75rem',
            }}
          >
            <span className="form-hint">Changes apply across all tabs when you click Save Profile.</span>
            <button type="submit" className="btn btn-primary" disabled={saving}>
              <Check size={16} /> {saving ? 'Saving...' : 'Save Profile'}
            </button>
          </div>
        </div>
      </form>

      <ConfirmDialog
        isOpen={Boolean(photoToDelete)}
        title="Delete Photograph"
        message="Are you sure you want to remove this photograph from your profile?"
        confirmLabel="Delete Photo"
        variant="danger"
        isBusy={deletingPhoto}
        onConfirm={handleDeletePhoto}
        onCancel={() => setPhotoToDelete(null)}
      />
    </div>
  );
};
