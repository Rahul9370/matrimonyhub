import React from 'react';
import { Link } from 'react-router-dom';
import { Briefcase, GraduationCap, MapPin, Heart, Bookmark } from 'lucide-react';
import type { PublicProfileCard } from '../types/api';
import { formatHeightCm, formatMaritalStatus } from '../utils/formatters';
import { ProtectedImage } from './ProtectedImage';

interface ProfileCardProps {
  profile: PublicProfileCard;
  onSendInterest?: (profileId: string) => void;
  onShortlist?: (profileId: string) => void;
  isShortlisted?: boolean;
  actionDisabled?: boolean;
  isGuestPreview?: boolean;
}

export const ProfileCard: React.FC<ProfileCardProps> = ({
  profile,
  onSendInterest,
  onShortlist,
  isShortlisted = false,
  actionDisabled = false,
  isGuestPreview = false,
}) => {
  const detailPath = isGuestPreview ? '/register' : `/profiles/${profile.id}`;

  return (
    <article className="profile-card" data-testid={`profile-card-${profile.id}`}>
      <Link to={detailPath} className="profile-card-media" aria-label={`View ${profile.full_name}'s profile`}>
        <ProtectedImage
          src={profile.primary_photo_url}
          alt={`${profile.full_name} profile portrait`}
          fallbackName={profile.full_name}
          privacyHint={profile.primary_photo_url ? 'Photo gated' : 'Photo on request'}
        />
        {profile.compatibility_score !== null && profile.compatibility_score !== undefined && (
          <span className="profile-card-score" title="Preference alignment score">
            {Math.round(profile.compatibility_score)}% Match
          </span>
        )}
      </Link>

      <div className="profile-card-body">
        <div className="profile-card-title">
          <h3>
            <Link to={detailPath} style={{ color: 'inherit' }}>
              {profile.full_name}
            </Link>
          </h3>
          <span className="badge badge-neutral">{profile.age} yrs</span>
        </div>

        <div className="profile-card-meta">
          <span>{formatHeightCm(profile.height_cm)}</span>
          <span>•</span>
          <span>{formatMaritalStatus(profile.marital_status)}</span>
          {profile.mother_tongue && (
            <>
              <span>•</span>
              <span>{profile.mother_tongue}</span>
            </>
          )}
        </div>

        {profile.headline && <p className="profile-card-headline">{profile.headline}</p>}

        <div className="profile-card-meta" style={{ marginTop: '0.15rem' }}>
          {profile.occupation && (
            <span className="profile-card-meta-item">
              <Briefcase size={14} aria-hidden="true" />
              {profile.occupation}
            </span>
          )}
          {profile.highest_education && (
            <span className="profile-card-meta-item">
              <GraduationCap size={14} aria-hidden="true" />
              {profile.highest_education}
            </span>
          )}
          {(profile.city || profile.state) && (
            <span className="profile-card-meta-item">
              <MapPin size={14} aria-hidden="true" />
              {[profile.city, profile.state].filter(Boolean).join(', ')}
            </span>
          )}
        </div>

        {profile.match_reasons && profile.match_reasons.length > 0 && (
          <div className="profile-card-reasons">
            {profile.match_reasons.slice(0, 2).map((reason) => (
              <span key={reason} className="badge badge-accent">
                {reason}
              </span>
            ))}
          </div>
        )}

        <div className="profile-card-actions">
          <Link to={detailPath} className="btn btn-secondary btn-sm" style={{ flex: 1 }}>
            {isGuestPreview ? 'Join to View' : 'View Profile'}
          </Link>
          {onSendInterest && !isGuestPreview && (
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => onSendInterest(profile.id)}
              disabled={actionDisabled}
              title="Send Interest"
            >
              <Heart size={14} aria-hidden="true" /> Interest
            </button>
          )}
          {onShortlist && !isGuestPreview && (
            <button
              type="button"
              className={`btn btn-sm ${isShortlisted ? 'btn-accent' : 'btn-ghost'}`}
              onClick={() => onShortlist(profile.id)}
              disabled={actionDisabled}
              aria-label={isShortlisted ? 'Shortlisted' : 'Add to shortlist'}
              title={isShortlisted ? 'Shortlisted' : 'Shortlist'}
            >
              <Bookmark size={15} aria-hidden="true" />
            </button>
          )}
        </div>
      </div>
    </article>
  );
};
