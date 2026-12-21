import React, { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Filter, RotateCcw, Search } from 'lucide-react';
import { EmptyState } from '../components/EmptyState';
import { LoadingSpinner } from '../components/LoadingSpinner';
import { ProfileCard } from '../components/ProfileCard';
import { useToast } from '../hooks/useToast';
import { extractApiErrorMessage } from '../services/apiClient';
import { interactionService } from '../services/interactionService';
import { matchService } from '../services/matchService';
import type { PaginatedMatchesResponse, SearchFilters } from '../types/api';

const EMPTY_FILTERS: SearchFilters = {
  q: '',
  gender: '',
  min_age: '',
  max_age: '',
  location: '',
  education: '',
  occupation: '',
  min_height: '',
  max_height: '',
  income_range: '',
  marital_status: '',
  diet: '',
  community: '',
  profile_status: '',
  sort: 'compatibility',
  page: 1,
};

function filtersFromSearchParams(params: URLSearchParams): SearchFilters {
  return {
    q: params.get('q') || '',
    gender: params.get('gender') || '',
    min_age: params.get('min_age') || '',
    max_age: params.get('max_age') || '',
    location: params.get('location') || '',
    education: params.get('education') || '',
    occupation: params.get('occupation') || '',
    min_height: params.get('min_height') || '',
    max_height: params.get('max_height') || '',
    income_range: params.get('income_range') || '',
    marital_status: params.get('marital_status') || '',
    diet: params.get('diet') || '',
    community: params.get('community') || '',
    profile_status: params.get('profile_status') || '',
    sort: params.get('sort') || 'compatibility',
    page: Number(params.get('page') || '1') || 1,
  };
}

export const SearchPage: React.FC = () => {
  const { showToast } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();

  const [draftFilters, setDraftFilters] = useState<SearchFilters>(() =>
    filtersFromSearchParams(searchParams),
  );
  const [appliedFilters, setAppliedFilters] = useState<SearchFilters>(() =>
    filtersFromSearchParams(searchParams),
  );
  const [results, setResults] = useState<PaginatedMatchesResponse | null>(null);
  const [shortlistedIds, setShortlistedIds] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  const runSearch = useCallback(async () => {
    setLoading(true);
    try {
      const [searchRes, shortlistRes] = await Promise.all([
        matchService.searchProfiles(appliedFilters),
        interactionService.getShortlist(),
      ]);
      setResults(searchRes);
      setShortlistedIds(new Set(shortlistRes.map((s) => s.target_profile)));
    } catch (err) {
      showToast(extractApiErrorMessage(err, 'Unable to search profiles.'), 'error');
    } finally {
      setLoading(false);
    }
  }, [appliedFilters, showToast]);

  useEffect(() => {
    runSearch();
  }, [runSearch]);

  const applyAndSyncUrl = (nextFilters: SearchFilters) => {
    const cleaned = new URLSearchParams();
    for (const [k, v] of Object.entries(nextFilters)) {
      if (v !== undefined && v !== null && String(v).trim() !== '' && !(k === 'page' && v === 1)) {
        cleaned.set(k, String(v));
      }
    }
    setSearchParams(cleaned, { replace: true });
    setAppliedFilters(nextFilters);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const next = { ...draftFilters, page: 1 };
    setDraftFilters(next);
    applyAndSyncUrl(next);
    setMobileFiltersOpen(false);
  };

  const handleReset = () => {
    setDraftFilters(EMPTY_FILTERS);
    applyAndSyncUrl(EMPTY_FILTERS);
  };

  const handleSendInterest = async (profileId: string) => {
    setBusyId(profileId);
    try {
      await interactionService.sendInterest(profileId, 'Hello, I came across your profile on MatrimonyHub and would like to connect.');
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
          <h1>Search Matrimonial Profiles</h1>
          <p className="page-subtitle">
            Filter verified member profiles by age, city, education, career, lifestyle, and compatibility.
          </p>
        </div>
        <button
          type="button"
          className="btn btn-secondary mobile-filter-toggle"
          onClick={() => setMobileFiltersOpen((v) => !v)}
        >
          <Filter size={16} /> {mobileFiltersOpen ? 'Hide Filters' : 'Show Filters'}
        </button>
      </div>

      <div className="search-layout">
        {/* Filter Sidebar */}
        <aside className={`card filter-sidebar ${mobileFiltersOpen ? 'open' : ''}`}>
          <form onSubmit={handleSubmit} className="card-body">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
              <h2 style={{ fontSize: '1.15rem', margin: 0 }}>Filters</h2>
              <button type="button" className="btn btn-ghost btn-sm" onClick={handleReset}>
                <RotateCcw size={14} /> Reset
              </button>
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="sf-q">Keyword</label>
              <input
                id="sf-q"
                type="text"
                className="form-input"
                placeholder="Name, profession, city..."
                value={draftFilters.q || ''}
                onChange={(e) => setDraftFilters({ ...draftFilters, q: e.target.value })}
              />
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="sf-gender">Gender</label>
              <select
                id="sf-gender"
                className="form-select"
                value={draftFilters.gender || ''}
                onChange={(e) => setDraftFilters({ ...draftFilters, gender: e.target.value })}
              >
                <option value="">All Genders</option>
                <option value="FEMALE">Female</option>
                <option value="MALE">Male</option>
                <option value="OTHER">Other</option>
              </select>
            </div>

            <div className="form-grid-2">
              <div className="form-group">
                <label className="form-label" htmlFor="sf-min-age">Min Age</label>
                <input
                  id="sf-min-age"
                  type="number"
                  min={18}
                  max={90}
                  className="form-input"
                  value={draftFilters.min_age || ''}
                  onChange={(e) => setDraftFilters({ ...draftFilters, min_age: e.target.value })}
                />
              </div>
              <div className="form-group">
                <label className="form-label" htmlFor="sf-max-age">Max Age</label>
                <input
                  id="sf-max-age"
                  type="number"
                  min={18}
                  max={90}
                  className="form-input"
                  value={draftFilters.max_age || ''}
                  onChange={(e) => setDraftFilters({ ...draftFilters, max_age: e.target.value })}
                />
              </div>
            </div>

            <div className="form-grid-2">
              <div className="form-group">
                <label className="form-label" htmlFor="sf-min-height">Min Height (cm)</label>
                <input
                  id="sf-min-height"
                  type="number"
                  min={120}
                  max={220}
                  className="form-input"
                  value={draftFilters.min_height || ''}
                  onChange={(e) => setDraftFilters({ ...draftFilters, min_height: e.target.value })}
                />
              </div>
              <div className="form-group">
                <label className="form-label" htmlFor="sf-max-height">Max Height (cm)</label>
                <input
                  id="sf-max-height"
                  type="number"
                  min={120}
                  max={220}
                  className="form-input"
                  value={draftFilters.max_height || ''}
                  onChange={(e) => setDraftFilters({ ...draftFilters, max_height: e.target.value })}
                />
              </div>
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="sf-location">Location (City / State)</label>
              <input
                id="sf-location"
                type="text"
                className="form-input"
                placeholder="Bengaluru, Pune, Mumbai"
                value={draftFilters.location || ''}
                onChange={(e) => setDraftFilters({ ...draftFilters, location: e.target.value })}
              />
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="sf-education">Education</label>
              <input
                id="sf-education"
                type="text"
                className="form-input"
                placeholder="B.Tech, MBA, MD..."
                value={draftFilters.education || ''}
                onChange={(e) => setDraftFilters({ ...draftFilters, education: e.target.value })}
              />
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="sf-occupation">Occupation</label>
              <input
                id="sf-occupation"
                type="text"
                className="form-input"
                placeholder="Architect, Engineer..."
                value={draftFilters.occupation || ''}
                onChange={(e) => setDraftFilters({ ...draftFilters, occupation: e.target.value })}
              />
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="sf-marital">Marital Status</label>
              <select
                id="sf-marital"
                className="form-select"
                value={draftFilters.marital_status || ''}
                onChange={(e) => setDraftFilters({ ...draftFilters, marital_status: e.target.value })}
              >
                <option value="">Any</option>
                <option value="NEVER_MARRIED">Never Married</option>
                <option value="DIVORCED">Divorced</option>
                <option value="WIDOWED">Widowed</option>
                <option value="AWAITING_DIVORCE">Awaiting Divorce</option>
              </select>
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="sf-diet">Diet</label>
              <select
                id="sf-diet"
                className="form-select"
                value={draftFilters.diet || ''}
                onChange={(e) => setDraftFilters({ ...draftFilters, diet: e.target.value })}
              >
                <option value="">Any Diet</option>
                <option value="VEGETARIAN">Vegetarian</option>
                <option value="EGGETARIAN">Eggetarian</option>
                <option value="NON_VEGETARIAN">Non-Vegetarian</option>
                <option value="JAIN">Jain</option>
                <option value="VEGAN">Vegan</option>
              </select>
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="sf-community">Religion / Community (Consent-only)</label>
              <input
                id="sf-community"
                type="text"
                className="form-input"
                placeholder="Optional"
                value={draftFilters.community || ''}
                onChange={(e) => setDraftFilters({ ...draftFilters, community: e.target.value })}
              />
            </div>

            <div className="form-group">
              <label className="checkbox-row" htmlFor="sf-with-photos">
                <input
                  id="sf-with-photos"
                  type="checkbox"
                  checked={draftFilters.profile_status === 'with_photos'}
                  onChange={(e) =>
                    setDraftFilters({
                      ...draftFilters,
                      profile_status: e.target.checked ? 'with_photos' : '',
                    })
                  }
                />
                <span>Only profiles with photos</span>
              </label>
            </div>

            <button type="submit" className="btn btn-primary" style={{ width: '100%' }}>
              <Search size={16} /> Apply Filters
            </button>
          </form>
        </aside>

        {/* Results Pane */}
        <div>
          <div className="search-toolbar card" style={{ marginBottom: '1.2rem' }}>
            <div className="card-body" style={{ padding: '0.85rem 1.15rem', display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '0.75rem' }}>
              <span style={{ fontWeight: 600, fontSize: '0.92rem' }}>
                {loading ? 'Searching...' : `${results?.count ?? 0} profiles found`}
              </span>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <label className="form-label" htmlFor="sf-sort" style={{ margin: 0 }}>Sort by:</label>
                <select
                  id="sf-sort"
                  className="form-select"
                  style={{ width: 'auto' }}
                  value={appliedFilters.sort || 'compatibility'}
                  onChange={(e) => {
                    const next = { ...draftFilters, sort: e.target.value, page: 1 };
                    setDraftFilters(next);
                    applyAndSyncUrl(next);
                  }}
                >
                  <option value="compatibility">Compatibility Score</option>
                  <option value="newest">Newest Profiles</option>
                  <option value="age_asc">Age (Low to High)</option>
                  <option value="age_desc">Age (High to Low)</option>
                </select>
              </div>
            </div>
          </div>

          {loading ? (
            <LoadingSpinner label="Searching verified profiles..." />
          ) : !results || results.results.length === 0 ? (
            <EmptyState
              icon={<Search size={24} />}
              title="No profiles matched your filters"
              description="Try clearing a few filters or broadening your location and age range."
              action={
                <button type="button" className="btn btn-secondary" onClick={handleReset}>
                  Clear All Filters
                </button>
              }
            />
          ) : (
            <>
              <div className="cards-grid cards-grid-2">
                {results.results.map((profile) => (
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

              {(results.previous || results.next) && (
                <div className="pagination-row">
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    disabled={!results.previous}
                    onClick={() =>
                      applyAndSyncUrl({
                        ...appliedFilters,
                        page: Math.max(1, (appliedFilters.page || 1) - 1),
                      })
                    }
                  >
                    Previous
                  </button>
                  <span className="form-hint">Page {appliedFilters.page || 1}</span>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    disabled={!results.next}
                    onClick={() =>
                      applyAndSyncUrl({
                        ...appliedFilters,
                        page: (appliedFilters.page || 1) + 1,
                      })
                    }
                  >
                    Next
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};
