import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Bookmark,
  CheckCircle2,
  Heart,
  SlidersHorizontal,
  Sparkles,
  UserCheck,
} from 'lucide-react';
import { EmptyState } from '../components/EmptyState';
import { LoadingSpinner } from '../components/LoadingSpinner';
import { ProfileCard } from '../components/ProfileCard';
import { useAuth } from '../hooks/useAuth';
import { useToast } from '../hooks/useToast';
import { extractApiErrorMessage } from '../services/apiClient';
import { interactionService } from '../services/interactionService';
import { matchService } from '../services/matchService';
import { profileService } from '../services/profileService';
import type { Interest, MyProfile, PublicProfileCard } from '../types/api';

export const DashboardPage: React.FC = () => {
  const { user } = useAuth();
  const { showToast } = useToast();

  const [myProfile, setMyProfile] = useState<MyProfile | null>(null);
  const [matches, setMatches] = useState<PublicProfileCard[]>([]);
  const [recentlyViewed, setRecentlyViewed] = useState<PublicProfileCard[]>([]);
  const [receivedInterests, setReceivedInterests] = useState<Interest[]>([]);
  const [shortlistedIds, setShortlistedIds] = useState<Set<string>>(new Set());
  const [totalMatchesCount, setTotalMatchesCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    try {
      const [profileData, matchData, recentData, receivedData, shortlistData] = await Promise.all([
        profileService.getMyProfile(),
        matchService.getRecommended(1, 6),
        profileService.getRecentlyViewed(),
        interactionService.getInterests('received'),
        interactionService.getShortlist(),
      ]);
      setMyProfile(profileData);
      setMatches(matchData.results);
      setTotalMatchesCount(matchData.count);
      setRecentlyViewed(recentData);
      setReceivedInterests(receivedData.filter((item) => item.status === 'PENDING'));
      setShortlistedIds(new Set(shortlistData.map((s) => s.target_profile)));
    } catch (err) {
      showToast(extractApiErrorMessage(err, 'Unable to load your dashboard.'), 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const handleSendInterest = async (profileId: string) => {
    setBusyId(profileId);
    try {
      await interactionService.sendInterest(profileId, 'Hello, I found your profile thoughtful and would like to connect.');
      showToast('Interest request sent!', 'success');
    } catch (err) {
      showToast(extractApiErrorMessage(err), 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleToggleShortlist = async (profileId: string) => {
    setBusyId(profileId);
    try {
      if (shortlistedIds.has(profileId)) {
        await interactionService.removeFromShortlist(profileId);
        setShortlistedIds((prev) => {
          const next = new Set(prev);
          next.delete(profileId);
          return next;
        });
        showToast('Removed from shortlist.', 'info');
      } else {
        await interactionService.addToShortlist(profileId);
        setShortlistedIds((prev) => new Set(prev).add(profileId));
        showToast('Added to your shortlist.', 'success');
      }
    } catch (err) {
      showToast(extractApiErrorMessage(err), 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleRespondInterest = async (interestId: string, action: 'accept' | 'reject') => {
    setBusyId(interestId);
    try {
      await interactionService.respondToInterest(interestId, action);
      setReceivedInterests((prev) => prev.filter((item) => item.id !== interestId));
      showToast(action === 'accept' ? 'Interest accepted! Messaging is now unlocked.' : 'Interest declined.', 'success');
    } catch (err) {
      showToast(extractApiErrorMessage(err), 'error');
    } finally {
      setBusyId(null);
    }
  };

  if (loading) {
    return (
      <div className="container page-section">
        <LoadingSpinner label="Preparing your MatrimonyHub dashboard..." />
      </div>
    );
  }

  return (
    <div className="container page-section">
      <div className="page-header">
        <div>
          <h1>Namaste, {user?.full_name.split(' ')[0]}</h1>
          <p className="page-subtitle">
            Manage your biodata visibility, review incoming interests, and explore compatible matches.
          </p>
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.65rem' }}>
          <Link to="/profile/edit" className="btn btn-secondary">
            <UserCheck size={16} /> Edit Profile
          </Link>
          <Link to="/preferences" className="btn btn-secondary">
            <SlidersHorizontal size={16} /> Partner Preferences
          </Link>
          <Link to="/search" className="btn btn-primary">
            Search Profiles <ArrowRight size={16} />
          </Link>
        </div>
      </div>

      {/* Profile Completion Banner */}
      {myProfile && (
        <section className="card completion-card" style={{ marginBottom: '1.75rem' }}>
          <div className="card-body completion-grid">
            <div>
              <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '0.6rem', marginBottom: '0.45rem' }}>
                <h2 style={{ fontSize: '1.25rem', margin: 0 }}>
                  Profile Completion: {myProfile.completion_percentage}%
                </h2>
                {myProfile.is_published ? (
                  <span className="badge badge-success">
                    <CheckCircle2 size={13} /> Published
                  </span>
                ) : (
                  <span className="badge badge-warning">Draft (Not Published)</span>
                )}
                <span
                  className={`badge ${
                    myProfile.moderation_status === 'APPROVED'
                      ? 'badge-success'
                      : myProfile.moderation_status === 'REJECTED'
                        ? 'badge-danger'
                        : 'badge-neutral'
                  }`}
                >
                  Moderation: {myProfile.moderation_status}
                </span>
              </div>
              <div className="progress-track" aria-label="Profile completion percentage">
                <div className="progress-fill" style={{ width: `${myProfile.completion_percentage}%` }} />
              </div>
              <p className="form-hint" style={{ margin: '0.55rem 0 0' }}>
                {myProfile.is_published
                  ? 'Your profile is visible according to your privacy settings.'
                  : 'Complete your city, education, and occupation, then publish your profile from Edit Profile.'}
              </p>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end' }}>
              <Link to="/profile/edit" className="btn btn-primary">
                {myProfile.is_published ? 'Update Profile & Privacy' : 'Complete & Publish Profile'}
              </Link>
            </div>
          </div>
        </section>
      )}

      {/* Quick Summary Stats */}
      <div className="stats-grid">
        <div className="stat-card">
          <div className="stat-label">Recommended Matches</div>
          <div className="stat-value">{totalMatchesCount}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Pending Received Interests</div>
          <div className="stat-value">{receivedInterests.length}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Shortlisted Profiles</div>
          <div className="stat-value">{shortlistedIds.size}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Recently Viewed</div>
          <div className="stat-value">{recentlyViewed.length}</div>
        </div>
      </div>

      {/* Pending Received Interests */}
      {receivedInterests.length > 0 && (
        <section style={{ marginBottom: '2.25rem' }}>
          <div className="page-header" style={{ marginBottom: '1rem' }}>
            <div>
              <h2 style={{ fontSize: '1.35rem' }}>Pending Interest Requests</h2>
              <p className="page-subtitle">Respond to members who would like to connect with you.</p>
            </div>
            <Link to="/interests" className="btn btn-ghost btn-sm">
              Manage All Interests <ArrowRight size={15} />
            </Link>
          </div>
          <div style={{ display: 'grid', gap: '0.85rem' }}>
            {receivedInterests.slice(0, 3).map((interest) => (
              <div key={interest.id} className="card">
                <div
                  className="card-body"
                  style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '1rem' }}
                >
                  <div>
                    <div style={{ fontWeight: 700 }}>
                      {interest.sender_profile ? (
                        <Link to={`/profiles/${interest.sender_profile.id}`}>
                          {interest.sender_profile.full_name}
                        </Link>
                      ) : (
                        'Member'
                      )}{' '}
                      {interest.sender_profile && (
                        <span style={{ fontWeight: 500, color: 'var(--color-text-secondary)', fontSize: '0.9rem' }}>
                          • {interest.sender_profile.age} yrs • {interest.sender_profile.city}
                        </span>
                      )}
                    </div>
                    {interest.message && (
                      <p style={{ margin: '0.25rem 0 0', fontSize: '0.9rem', color: 'var(--color-text-secondary)' }}>
                        &ldquo;{interest.message}&rdquo;
                      </p>
                    )}
                  </div>
                  <div style={{ display: 'flex', gap: '0.5rem' }}>
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      disabled={busyId === interest.id}
                      onClick={() => handleRespondInterest(interest.id, 'accept')}
                    >
                      <Heart size={14} /> Accept
                    </button>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      disabled={busyId === interest.id}
                      onClick={() => handleRespondInterest(interest.id, 'reject')}
                    >
                      Decline
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Recommended Matches */}
      <section style={{ marginBottom: '2.5rem' }}>
        <div className="page-header" style={{ marginBottom: '1.1rem' }}>
          <div>
            <h2>Top Recommended Matches</h2>
            <p className="page-subtitle">Ranked by alignment with your partner preferences.</p>
          </div>
          <Link to="/matches" className="btn btn-secondary btn-sm">
            See All Matches <ArrowRight size={15} />
          </Link>
        </div>

        {matches.length === 0 ? (
          <EmptyState
            icon={<Sparkles size={24} />}
            title="No matches found yet"
            description="Try widening your partner age, height, or city preferences, or search all active profiles."
            action={
              <Link to="/preferences" className="btn btn-primary">
                Adjust Partner Preferences
              </Link>
            }
          />
        ) : (
          <div className="cards-grid">
            {matches.map((profile) => (
              <ProfileCard
                key={profile.id}
                profile={profile}
                onSendInterest={handleSendInterest}
                onShortlist={handleToggleShortlist}
                isShortlisted={shortlistedIds.has(profile.id)}
                actionDisabled={busyId === profile.id}
              />
            ))}
          </div>
        )}
      </section>

      {/* Recently Viewed */}
      {recentlyViewed.length > 0 && (
        <section>
          <div className="page-header" style={{ marginBottom: '1.1rem' }}>
            <div>
              <h2>Recently Viewed Profiles</h2>
              <p className="page-subtitle">Profiles you opened recently.</p>
            </div>
            <Link to="/shortlist" className="btn btn-ghost btn-sm">
              <Bookmark size={15} /> View Shortlist
            </Link>
          </div>
          <div className="cards-grid">
            {recentlyViewed.slice(0, 3).map((profile) => (
              <ProfileCard
                key={profile.id}
                profile={profile}
                onShortlist={handleToggleShortlist}
                isShortlisted={shortlistedIds.has(profile.id)}
                actionDisabled={busyId === profile.id}
              />
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
