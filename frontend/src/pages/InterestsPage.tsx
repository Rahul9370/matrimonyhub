import React, { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Check, Heart, MessageSquare, X } from 'lucide-react';
import { EmptyState } from '../components/EmptyState';
import { LoadingSpinner } from '../components/LoadingSpinner';
import { useAuth } from '../hooks/useAuth';
import { useToast } from '../hooks/useToast';
import { extractApiErrorMessage } from '../services/apiClient';
import { interactionService } from '../services/interactionService';
import { messagingService } from '../services/messagingService';
import type { Interest } from '../types/api';
import { formatRelativeDate } from '../utils/formatters';

type DirectionTab = 'received' | 'sent' | 'accepted' | 'all';

export const InterestsPage: React.FC = () => {
  const { user } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [direction, setDirection] = useState<DirectionTab>('received');
  const [interests, setInterests] = useState<Interest[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);

  const loadInterests = useCallback(async () => {
    setLoading(true);
    try {
      const data = await interactionService.getInterests(direction);
      setInterests(data);
    } catch (err) {
      showToast(extractApiErrorMessage(err, 'Unable to load interests.'), 'error');
    } finally {
      setLoading(false);
    }
  }, [direction, showToast]);

  useEffect(() => {
    loadInterests();
  }, [loadInterests]);

  const handleRespond = async (interestId: string, action: 'accept' | 'reject' | 'cancel') => {
    setBusyId(interestId);
    try {
      await interactionService.respondToInterest(interestId, action);
      await loadInterests();
      showToast(
        action === 'accept'
          ? 'Interest accepted! You can now message each other.'
          : action === 'reject'
            ? 'Interest declined.'
            : 'Interest cancelled.',
        'success',
      );
    } catch (err) {
      showToast(extractApiErrorMessage(err), 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleMessage = async (otherUserId: string) => {
    setBusyId(otherUserId);
    try {
      const conv = await messagingService.openConversationWithUser(otherUserId);
      navigate(`/messages?conversation=${conv.id}`);
    } catch (err) {
      showToast(extractApiErrorMessage(err), 'error');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="container page-section">
      <div className="page-header">
        <div>
          <h1>Interest Requests</h1>
          <p className="page-subtitle">Review received invitations, sent interests, and mutual connections.</p>
        </div>
        <Link to="/matches" className="btn btn-primary">
          Explore Matches
        </Link>
      </div>

      <div className="tab-bar" role="tablist" aria-label="Interest direction">
        {[
          { id: 'received', label: 'Received' },
          { id: 'sent', label: 'Sent' },
          { id: 'accepted', label: 'Accepted Connections' },
          { id: 'all', label: 'All Activity' },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={direction === tab.id}
            className={`tab-btn ${direction === tab.id ? 'active' : ''}`}
            onClick={() => setDirection(tab.id as DirectionTab)}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {loading ? (
        <LoadingSpinner label="Loading interest requests..." />
      ) : interests.length === 0 ? (
        <EmptyState
          icon={<Heart size={24} />}
          title="No interest requests here yet"
          description="Browse compatible profiles and express interest to start a meaningful connection."
          action={
            <Link to="/search" className="btn btn-primary">
              Search Profiles
            </Link>
          }
        />
      ) : (
        <div style={{ display: 'grid', gap: '1rem' }}>
          {interests.map((item) => {
            const isSender = Boolean(user && item.sender === user.id);
            const peerProfile = isSender ? item.receiver_profile : item.sender_profile;
            const peerUserId = isSender ? item.receiver : item.sender;
            const statusClass =
              item.status === 'ACCEPTED'
                ? 'badge-success'
                : item.status === 'PENDING'
                  ? 'badge-warning'
                  : item.status === 'REJECTED'
                    ? 'badge-danger'
                    : 'badge-neutral';

            return (
              <div key={item.id} className="card">
                <div
                  className="card-body"
                  style={{
                    display: 'flex',
                    flexWrap: 'wrap',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '1rem',
                  }}
                >
                  <div>
                    <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '0.5rem' }}>
                      <strong style={{ fontSize: '1.05rem' }}>
                        {peerProfile ? (
                          <Link to={`/profiles/${peerProfile.id}`}>{peerProfile.full_name}</Link>
                        ) : (
                          'Member'
                        )}
                      </strong>
                      <span className={`badge ${statusClass}`}>{item.status}</span>
                      <span className="badge badge-neutral">{isSender ? 'Sent' : 'Received'}</span>
                      <span className="form-hint">{formatRelativeDate(item.updated_at)}</span>
                    </div>

                    {peerProfile && (
                      <div style={{ fontSize: '0.88rem', color: 'var(--color-text-secondary)', marginTop: '0.25rem' }}>
                        {peerProfile.age} yrs • {peerProfile.occupation || 'Member'} •{' '}
                        {[peerProfile.city, peerProfile.state].filter(Boolean).join(', ')}
                      </div>
                    )}

                    {item.message && (
                      <p style={{ margin: '0.45rem 0 0', fontSize: '0.9rem', color: 'var(--color-text)' }}>
                        &ldquo;{item.message}&rdquo;
                      </p>
                    )}
                  </div>

                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
                    {peerProfile && (
                      <Link to={`/profiles/${peerProfile.id}`} className="btn btn-secondary btn-sm">
                        View Profile
                      </Link>
                    )}

                    {item.status === 'PENDING' && !isSender && (
                      <>
                        <button
                          type="button"
                          className="btn btn-primary btn-sm"
                          disabled={busyId === item.id}
                          onClick={() => handleRespond(item.id, 'accept')}
                        >
                          <Check size={14} /> Accept
                        </button>
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          disabled={busyId === item.id}
                          onClick={() => handleRespond(item.id, 'reject')}
                        >
                          <X size={14} /> Decline
                        </button>
                      </>
                    )}

                    {item.status === 'PENDING' && isSender && (
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        disabled={busyId === item.id}
                        onClick={() => handleRespond(item.id, 'cancel')}
                      >
                        Cancel Request
                      </button>
                    )}

                    {item.status === 'ACCEPTED' && (
                      <button
                        type="button"
                        className="btn btn-primary btn-sm"
                        disabled={busyId === peerUserId}
                        onClick={() => handleMessage(peerUserId)}
                      >
                        <MessageSquare size={14} /> Message
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
