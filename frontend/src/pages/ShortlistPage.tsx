import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bookmark, Trash2 } from 'lucide-react';
import { EmptyState } from '../components/EmptyState';
import { LoadingSpinner } from '../components/LoadingSpinner';
import { ProfileCard } from '../components/ProfileCard';
import { useToast } from '../hooks/useToast';
import { extractApiErrorMessage } from '../services/apiClient';
import { interactionService } from '../services/interactionService';
import type { ShortlistedProfile } from '../types/api';

export const ShortlistPage: React.FC = () => {
  const { showToast } = useToast();
  const [items, setItems] = useState<ShortlistedProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);

  const loadShortlist = useCallback(async () => {
    setLoading(true);
    try {
      const data = await interactionService.getShortlist();
      setItems(data);
    } catch (err) {
      showToast(extractApiErrorMessage(err, 'Unable to load shortlist.'), 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadShortlist();
  }, [loadShortlist]);

  const handleRemove = async (profileId: string) => {
    setBusyId(profileId);
    try {
      await interactionService.removeFromShortlist(profileId);
      setItems((prev) => prev.filter((item) => item.target_profile !== profileId));
      showToast('Removed from shortlist.', 'info');
    } catch (err) {
      showToast(extractApiErrorMessage(err), 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleSendInterest = async (profileId: string) => {
    setBusyId(profileId);
    try {
      await interactionService.sendInterest(profileId, 'Hello, I shortlisted your profile and would love to connect.');
      showToast('Interest request sent!', 'success');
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
          <h1>Shortlisted Profiles</h1>
          <p className="page-subtitle">Profiles you saved for closer family discussion and review.</p>
        </div>
        <Link to="/search" className="btn btn-secondary">
          Browse More Profiles
        </Link>
      </div>

      {loading ? (
        <LoadingSpinner label="Loading your shortlisted profiles..." />
      ) : items.length === 0 ? (
        <EmptyState
          icon={<Bookmark size={24} />}
          title="Your shortlist is empty"
          description="Bookmark promising profiles while browsing matches or search results to keep them handy here."
          action={
            <Link to="/matches" className="btn btn-primary">
              View Recommended Matches
            </Link>
          }
        />
      ) : (
        <div className="cards-grid">
          {items.map((entry) => (
            <div key={entry.id} style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
              <ProfileCard
                profile={entry.profile}
                onSendInterest={handleSendInterest}
                actionDisabled={busyId === entry.target_profile}
              />
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                style={{ color: 'var(--color-danger)' }}
                disabled={busyId === entry.target_profile}
                onClick={() => handleRemove(entry.target_profile)}
              >
                <Trash2 size={14} /> Remove from Shortlist
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
