import React, { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  Ban,
  Bookmark,
  Check,
  Flag,
  Heart,
  Lock,
  Mail,
  MessageSquare,
  Phone,
  X,
} from 'lucide-react';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { LoadingSpinner } from '../components/LoadingSpinner';
import { Modal } from '../components/Modal';
import { ProtectedImage } from '../components/ProtectedImage';
import { useAuth } from '../hooks/useAuth';
import { useToast } from '../hooks/useToast';
import { extractApiErrorMessage } from '../services/apiClient';
import { interactionService } from '../services/interactionService';
import { messagingService } from '../services/messagingService';
import { profileService } from '../services/profileService';
import type { ProfileDetail, ReportReason } from '../types/api';
import {
  formatDiet,
  formatFamilyType,
  formatFamilyValues,
  formatGender,
  formatHeightCm,
  formatLifestyle,
  formatMaritalStatus,
  formatProfileFor,
} from '../utils/formatters';

export const ProfileDetailPage: React.FC = () => {
  const { profileId } = useParams<{ profileId: string }>();
  const { user } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [profile, setProfile] = useState<ProfileDetail | null>(null);
  const [selectedPhotoIdx, setSelectedPhotoIdx] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const [interestModalOpen, setInterestModalOpen] = useState(false);
  const [interestGreeting, setInterestGreeting] = useState('');

  const [blockConfirmOpen, setBlockConfirmOpen] = useState(false);

  const [reportModalOpen, setReportModalOpen] = useState(false);
  const [reportReason, setReportReason] = useState<ReportReason>('FAKE_PROFILE');
  const [reportDetails, setReportDetails] = useState('');

  const loadDetail = useCallback(async () => {
    if (!profileId) return;
    setLoading(true);
    setError('');
    try {
      const data = await profileService.getProfileDetail(profileId);
      setProfile(data);
      setSelectedPhotoIdx(0);
    } catch (err) {
      setError(extractApiErrorMessage(err, 'Unable to load this profile.'));
    } finally {
      setLoading(false);
    }
  }, [profileId]);

  useEffect(() => {
    loadDetail();
  }, [loadDetail]);

  const isOwnProfile = Boolean(user && profile && user.id === profile.user_id);

  const handleSendInterest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile) return;
    setBusy(true);
    try {
      await interactionService.sendInterest(profile.id, interestGreeting.trim());
      setInterestModalOpen(false);
      setInterestGreeting('');
      await loadDetail();
      showToast('Interest request sent!', 'success');
    } catch (err) {
      showToast(extractApiErrorMessage(err), 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleRespondInterest = async (action: 'accept' | 'reject' | 'cancel') => {
    if (!profile?.interaction_state?.interest_id) return;
    setBusy(true);
    try {
      await interactionService.respondToInterest(profile.interaction_state.interest_id, action);
      await loadDetail();
      const msg =
        action === 'accept'
          ? 'Interest accepted! Contact details and messaging are now unlocked.'
          : action === 'reject'
            ? 'Interest declined.'
            : 'Interest cancelled.';
      showToast(msg, 'success');
    } catch (err) {
      showToast(extractApiErrorMessage(err), 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleToggleShortlist = async () => {
    if (!profile) return;
    setBusy(true);
    try {
      if (profile.interaction_state?.is_shortlisted) {
        await interactionService.removeFromShortlist(profile.id);
        showToast('Removed from shortlist.', 'info');
      } else {
        await interactionService.addToShortlist(profile.id);
        showToast('Added to shortlist.', 'success');
      }
      await loadDetail();
    } catch (err) {
      showToast(extractApiErrorMessage(err), 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleOpenMessage = async () => {
    if (!profile) return;
    setBusy(true);
    try {
      const conv = await messagingService.openConversationWithUser(profile.user_id);
      navigate(`/messages?conversation=${conv.id}`);
    } catch (err) {
      showToast(extractApiErrorMessage(err), 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleBlock = async () => {
    if (!profile) return;
    setBusy(true);
    try {
      await interactionService.blockProfile(profile.id, 'Blocked from profile page');
      setBlockConfirmOpen(false);
      showToast('Profile blocked. They can no longer contact or view you.', 'info');
      navigate('/search');
    } catch (err) {
      showToast(extractApiErrorMessage(err), 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleReportSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile) return;
    if (reportDetails.trim().length < 10) {
      showToast('Please provide at least 10 characters explaining your concern.', 'error');
      return;
    }
    setBusy(true);
    try {
      const res = await interactionService.reportProfile({
        target_profile_id: profile.id,
        reason: reportReason,
        details: reportDetails.trim(),
      });
      setReportModalOpen(false);
      setReportDetails('');
      showToast(res.detail, 'success');
    } catch (err) {
      showToast(extractApiErrorMessage(err), 'error');
    } finally {
      setBusy(false);
    }
  };

  if (loading) {
    return (
      <div className="container page-section">
        <LoadingSpinner label="Loading matrimonial biodata..." />
      </div>
    );
  }

  if (error || !profile) {
    return (
      <div className="container page-section">
        <div className="alert alert-error">{error || 'Profile not found.'}</div>
        <Link to="/search" className="btn btn-secondary">
          Back to Search
        </Link>
      </div>
    );
  }

  const activePhoto = profile.photos[selectedPhotoIdx] || profile.photos[0] || null;
  const state = profile.interaction_state;

  return (
    <div className="container page-section">
      <div className="detail-top-grid">
        {/* Photo Gallery */}
        <div className="card">
          <div className="detail-photo-stage">
            <ProtectedImage
              src={activePhoto?.image_url}
              alt={`${profile.full_name} profile portrait`}
              fallbackName={profile.full_name}
              privacyHint={
                profile.photo_visibility === 'ACCEPTED_INTERESTS'
                  ? 'Visible after interest acceptance'
                  : 'Private photograph'
              }
            />
          </div>
          {profile.photos.length > 1 && (
            <div className="detail-thumbs">
              {profile.photos.map((photo, idx) => (
                <button
                  key={photo.id}
                  type="button"
                  className={`detail-thumb-btn ${idx === selectedPhotoIdx ? 'active' : ''}`}
                  onClick={() => setSelectedPhotoIdx(idx)}
                  aria-label={`View photo ${idx + 1}`}
                >
                  <ProtectedImage
                    src={photo.image_url}
                    alt={`${profile.full_name} thumbnail ${idx + 1}`}
                    fallbackName={profile.full_name}
                  />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Summary & Actions */}
        <div className="card">
          <div className="card-body">
            <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: '0.75rem', alignItems: 'flex-start' }}>
              <div>
                <span className="badge badge-neutral" style={{ marginBottom: '0.5rem' }}>
                  Profile for {formatProfileFor(profile.profile_for)}
                </span>
                <h1>{profile.full_name}</h1>
                <p style={{ color: 'var(--color-text-secondary)', fontWeight: 500 }}>
                  {profile.age} yrs • {formatGender(profile.gender)} • {formatHeightCm(profile.height_cm)} •{' '}
                  {formatMaritalStatus(profile.marital_status)}
                </p>
              </div>
              {isOwnProfile && (
                <Link to="/profile/edit" className="btn btn-primary btn-sm">
                  Edit My Profile
                </Link>
              )}
            </div>

            {profile.headline && (
              <p style={{ fontSize: '1.02rem', fontWeight: 500, color: 'var(--color-text)', marginTop: '0.5rem' }}>
                {profile.headline}
              </p>
            )}

            <dl className="detail-dl" style={{ marginTop: '1rem' }}>
              <div>
                <dt>Location</dt>
                <dd>{[profile.city, profile.state, profile.country].filter(Boolean).join(', ') || 'Not specified'}</dd>
              </div>
              <div>
                <dt>Mother Tongue</dt>
                <dd>{profile.mother_tongue || 'Not specified'}</dd>
              </div>
              <div>
                <dt>Education</dt>
                <dd>{profile.highest_education || 'Not specified'}</dd>
              </div>
              <div>
                <dt>Profession</dt>
                <dd>{profile.occupation || 'Not specified'}</dd>
              </div>
              {(profile.religion || profile.community) && (
                <div>
                  <dt>Religion / Community</dt>
                  <dd>{[profile.religion, profile.community].filter(Boolean).join(' • ')}</dd>
                </div>
              )}
            </dl>

            {/* Interaction Controls */}
            {!isOwnProfile && state && (
              <div className="detail-actions-box">
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.6rem' }}>
                  {(!state.interest_status ||
                    state.interest_status === 'CANCELLED' ||
                    state.interest_status === 'REJECTED') && (
                    <button
                      type="button"
                      className="btn btn-primary"
                      disabled={busy}
                      onClick={() => setInterestModalOpen(true)}
                    >
                      <Heart size={16} /> Send Interest
                    </button>
                  )}

                  {state.interest_status === 'PENDING' && state.interest_direction === 'SENT' && (
                    <button
                      type="button"
                      className="btn btn-secondary"
                      disabled={busy}
                      onClick={() => handleRespondInterest('cancel')}
                    >
                      <X size={16} /> Cancel Sent Interest
                    </button>
                  )}

                  {state.interest_status === 'PENDING' && state.interest_direction === 'RECEIVED' && (
                    <>
                      <button
                        type="button"
                        className="btn btn-primary"
                        disabled={busy}
                        onClick={() => handleRespondInterest('accept')}
                      >
                        <Check size={16} /> Accept Interest
                      </button>
                      <button
                        type="button"
                        className="btn btn-secondary"
                        disabled={busy}
                        onClick={() => handleRespondInterest('reject')}
                      >
                        Decline
                      </button>
                    </>
                  )}

                  {state.can_message && (
                    <button
                      type="button"
                      className="btn btn-primary"
                      disabled={busy}
                      onClick={handleOpenMessage}
                    >
                      <MessageSquare size={16} /> Message
                    </button>
                  )}

                  <button
                    type="button"
                    className={`btn ${state.is_shortlisted ? 'btn-accent' : 'btn-secondary'}`}
                    disabled={busy}
                    onClick={handleToggleShortlist}
                  >
                    <Bookmark size={16} /> {state.is_shortlisted ? 'Shortlisted' : 'Shortlist'}
                  </button>
                </div>

                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.75rem', marginTop: '0.85rem' }}>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() => setBlockConfirmOpen(true)}
                  >
                    <Ban size={14} /> Block Member
                  </button>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    style={{ color: 'var(--color-danger)' }}
                    onClick={() => setReportModalOpen(true)}
                  >
                    <Flag size={14} /> Report Concern
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Contact Details Card */}
      <section className="card" style={{ marginTop: '1.5rem' }}>
        <div className="card-body">
          <h2 style={{ fontSize: '1.25rem', marginBottom: '0.75rem' }}>Contact Information</h2>
          {profile.contact_details.visible ? (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '1.5rem' }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem', fontWeight: 600 }}>
                <Mail size={16} /> {profile.contact_details.email}
              </span>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem', fontWeight: 600 }}>
                <Phone size={16} /> {profile.contact_details.mobile_number}
              </span>
            </div>
          ) : (
            <div className="alert alert-info" style={{ margin: 0 }}>
              <Lock size={17} />
              <span>{profile.contact_details.reason}</span>
            </div>
          )}
        </div>
      </section>

      {/* Biodata Sections */}
      <div className="detail-sections-grid">
        <section className="card">
          <div className="card-body">
            <h2 style={{ fontSize: '1.2rem', marginBottom: '0.75rem' }}>About &amp; Background</h2>
            <p style={{ color: 'var(--color-text-secondary)' }}>
              {profile.about_me || 'No personal introduction added yet.'}
            </p>
            <dl className="detail-dl">
              <div>
                <dt>Education Details</dt>
                <dd>{profile.education_details || 'Not specified'}</dd>
              </div>
              <div>
                <dt>Employer</dt>
                <dd>{profile.employer_name || 'Not specified'}</dd>
              </div>
              <div>
                <dt>Annual Income</dt>
                <dd>{profile.annual_income_range || 'Not specified'}</dd>
              </div>
            </dl>
          </div>
        </section>

        <section className="card">
          <div className="card-body">
            <h2 style={{ fontSize: '1.2rem', marginBottom: '0.75rem' }}>Family Details</h2>
            <dl className="detail-dl">
              <div>
                <dt>Family Type</dt>
                <dd>{formatFamilyType(profile.family_type)}</dd>
              </div>
              <div>
                <dt>Family Values</dt>
                <dd>{formatFamilyValues(profile.family_values)}</dd>
              </div>
              <div>
                <dt>Father&apos;s Occupation</dt>
                <dd>{profile.father_occupation || 'Not specified'}</dd>
              </div>
              <div>
                <dt>Mother&apos;s Occupation</dt>
                <dd>{profile.mother_occupation || 'Not specified'}</dd>
              </div>
              <div>
                <dt>Siblings</dt>
                <dd>{profile.siblings_count}</dd>
              </div>
              <div>
                <dt>Family Location</dt>
                <dd>{profile.family_location || 'Not specified'}</dd>
              </div>
            </dl>
          </div>
        </section>

        <section className="card">
          <div className="card-body">
            <h2 style={{ fontSize: '1.2rem', marginBottom: '0.75rem' }}>Lifestyle &amp; Interests</h2>
            <dl className="detail-dl">
              <div>
                <dt>Diet</dt>
                <dd>{formatDiet(profile.diet)}</dd>
              </div>
              <div>
                <dt>Smoking</dt>
                <dd>{formatLifestyle(profile.smoking)}</dd>
              </div>
              <div>
                <dt>Drinking</dt>
                <dd>{formatLifestyle(profile.drinking)}</dd>
              </div>
              <div>
                <dt>Hobbies</dt>
                <dd>{profile.hobbies || 'Not specified'}</dd>
              </div>
            </dl>
          </div>
        </section>

        {profile.horoscope && (
          <section className="card">
            <div className="card-body">
              <h2 style={{ fontSize: '1.2rem', marginBottom: '0.75rem' }}>Horoscope Details</h2>
              <dl className="detail-dl">
                <div>
                  <dt>Rashi</dt>
                  <dd>{profile.horoscope.rashi || 'Not specified'}</dd>
                </div>
                <div>
                  <dt>Nakshatra</dt>
                  <dd>{profile.horoscope.nakshatra || 'Not specified'}</dd>
                </div>
                <div>
                  <dt>Birth Time</dt>
                  <dd>{profile.horoscope.birth_time || 'Not specified'}</dd>
                </div>
                <div>
                  <dt>Birth Place</dt>
                  <dd>{profile.horoscope.birth_place || 'Not specified'}</dd>
                </div>
              </dl>
            </div>
          </section>
        )}
      </div>

      {/* Send Interest Modal */}
      <Modal
        isOpen={interestModalOpen}
        title={`Send Interest to ${profile.full_name}`}
        onClose={() => setInterestModalOpen(false)}
      >
        <form onSubmit={handleSendInterest}>
          <div className="form-group">
            <label className="form-label" htmlFor="interest-msg">Personal Greeting (Optional)</label>
            <textarea
              id="interest-msg"
              maxLength={300}
              className="form-textarea"
              placeholder="Write a respectful introduction..."
              value={interestGreeting}
              onChange={(e) => setInterestGreeting(e.target.value)}
            />
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.6rem' }}>
            <button type="button" className="btn btn-secondary" onClick={() => setInterestModalOpen(false)}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={busy}>
              {busy ? 'Sending...' : 'Send Interest'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Block Confirmation */}
      <ConfirmDialog
        isOpen={blockConfirmOpen}
        title={`Block ${profile.full_name}?`}
        message="Blocking hides your profile from this member, cancels pending interests, and disables messaging between both accounts."
        confirmLabel="Block Member"
        variant="danger"
        isBusy={busy}
        onConfirm={handleBlock}
        onCancel={() => setBlockConfirmOpen(false)}
      />

      {/* Safety Report Modal */}
      <Modal
        isOpen={reportModalOpen}
        title="Report Profile Safety Concern"
        onClose={() => setReportModalOpen(false)}
      >
        <form onSubmit={handleReportSubmit}>
          <div className="form-group">
            <label className="form-label" htmlFor="rep-reason">Reason</label>
            <select
              id="rep-reason"
              className="form-select"
              value={reportReason}
              onChange={(e) => setReportReason(e.target.value as ReportReason)}
            >
              <option value="FAKE_PROFILE">Suspected Fake Profile</option>
              <option value="HARASSMENT">Harassment or Abusive Behavior</option>
              <option value="INAPPROPRIATE_CONTENT">Inappropriate Content</option>
              <option value="SCAM_OR_FINANCIAL">Scam or Financial Solicitation</option>
              <option value="UNDERAGE_CONCERN">Underage Concern</option>
              <option value="OTHER">Other Safety Concern</option>
            </select>
          </div>
          <div className="form-group">
            <label className="form-label" htmlFor="rep-details">Details (minimum 10 characters)</label>
            <textarea
              id="rep-details"
              className="form-textarea"
              minLength={10}
              maxLength={1500}
              required
              placeholder="Describe the concern clearly for our moderation team..."
              value={reportDetails}
              onChange={(e) => setReportDetails(e.target.value)}
            />
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.6rem' }}>
            <button type="button" className="btn btn-secondary" onClick={() => setReportModalOpen(false)}>
              Cancel
            </button>
            <button type="submit" className="btn btn-danger" disabled={busy}>
              {busy ? 'Submitting...' : 'Submit Report'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
