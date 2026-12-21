import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Info, SlidersHorizontal, Sparkles } from 'lucide-react';
import { EmptyState } from '../components/EmptyState';
import { LoadingSpinner } from '../components/LoadingSpinner';
import { ProfileCard } from '../components/ProfileCard';
import { useToast } from '../hooks/useToast';
import { extractApiErrorMessage } from '../services/apiClient';
import { interactionService } from '../services/interactionService';
import { matchService } from '../services/matchService';
import type { PaginatedMatchesResponse } from '../types/api';

export const MatchesPage: React.FC = () => {
  const { showToast } = useToast();
  const [data, setData] = useState<PaginatedMatchesResponse | null>(null);
  const [shortlistedIds, setShortlistedIds] = useState<Set<string>>(new Set());
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);

  const loadMatches = useCallback(async () => {
    setLoading(true);
    try {
      const [matchRes, shortlistRes] = await Promise.all([
        matchService.getRecommended(page, 12),
        interactionService.getShortlist(),
      ]);
      setData(matchRes);
      setShortlistedIds(new Set(shortlistRes.map((s) => s.target_profile)));
    } catch (err) {
      showToast(extractApiErrorMessage(err, 'Unable to load recommended matches.'), 'error');
    } finally {
      setLoading(false);
    }
  }, [page, showToast]);

  useEffect(() => {
    loadMatches();
  }, [loadMatches]);

  const handleSendInterest = async (profileId: string) => {
    setBusyId(profileId);
    try {
      await interactionService.sendInterest(profileId, 'Hello, our preferences align well and I would love to connect.');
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
        showToast('Added to shortlist.', 'success');
      }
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
          <h1>Recommended Matches</h1>
          <p className="page-subtitle">
            Profiles ranked transparently by your partner preference criteria.
          </p>
        </div>
        <div style={{ display: 'flex', gap: '0.6rem' }}>
          <Link to="/preferences" className="btn btn-secondary">
            <SlidersHorizontal size={16} /> Edit Preferences
          </Link>
          <Link to="/search" className="btn btn-primary">
            Advanced Search
          </Link>
        </div>
      </div>

      {data?.disclaimer && (
        <div className="alert alert-info" style={{ marginBottom: '1.5rem' }}>
          <Info size={18} style={{ flexShrink: 0, marginTop: '0.15rem' }} />
          <div style={{ fontSize: '0.86rem' }}>
            <div>{data.disclaimer}</div>
            {data.weights && (
              <div style={{ marginTop: '0.35rem', color: 'var(--color-text-secondary)' }}>
                <strong>Criteria weights:</strong>{' '}
                {Object.entries(data.weights)
                  .map(([k, v]) => `${k} (${v}%)`)
                  .join(' • ')}
              </div>
            )}
          </div>
        </div>
      )}

      {loading ? (
        <LoadingSpinner label="Calculating compatibility matches..." />
      ) : !data || data.results.length === 0 ? (
        <EmptyState
          icon={<Sparkles size={24} />}
          title="No recommended matches available"
          description="Try broadening your partner preference ranges or explore the full directory via Search."
          action={
            <Link to="/search" className="btn btn-primary">
              Explore Search
            </Link>
          }
        />
      ) : (
        <>
          <div className="cards-grid">
            {data.results.map((profile) => (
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

          {(data.previous || data.next) && (
            <div className="pagination-row">
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                disabled={!data.previous}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                Previous
              </button>
              <span className="form-hint">Page {page} • {data.count} matches</span>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                disabled={!data.next}
                onClick={() => setPage((p) => p + 1)}
              >
                Next
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
};
