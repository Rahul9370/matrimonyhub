import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, SlidersHorizontal } from 'lucide-react';
import { LoadingSpinner } from '../components/LoadingSpinner';
import { useToast } from '../hooks/useToast';
import { extractApiErrorMessage } from '../services/apiClient';
import { profileService } from '../services/profileService';
import type { PartnerPreference } from '../types/api';

const MARITAL_OPTIONS = [
  { value: 'NEVER_MARRIED', label: 'Never Married' },
  { value: 'DIVORCED', label: 'Divorced' },
  { value: 'WIDOWED', label: 'Widowed' },
  { value: 'AWAITING_DIVORCE', label: 'Awaiting Divorce' },
];

const DIET_OPTIONS = [
  { value: 'VEGETARIAN', label: 'Vegetarian' },
  { value: 'EGGETARIAN', label: 'Eggetarian' },
  { value: 'NON_VEGETARIAN', label: 'Non-Vegetarian' },
  { value: 'JAIN', label: 'Jain' },
  { value: 'VEGAN', label: 'Vegan' },
  { value: 'OTHER', label: 'Other' },
];

const listToCsv = (items: string[]) => items.join(', ');
const csvToList = (raw: string) =>
  raw
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

export const PreferencesPage: React.FC = () => {
  const { showToast } = useToast();
  const [pref, setPref] = useState<PartnerPreference | null>(null);
  const [locationsText, setLocationsText] = useState('');
  const [educationsText, setEducationsText] = useState('');
  const [occupationsText, setOccupationsText] = useState('');
  const [religionsText, setReligionsText] = useState('');
  const [communitiesText, setCommunitiesText] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const loadPreferences = useCallback(async () => {
    setLoading(true);
    try {
      const data = await profileService.getMyPreferences();
      setPref(data);
      setLocationsText(listToCsv(data.preferred_locations));
      setEducationsText(listToCsv(data.preferred_educations));
      setOccupationsText(listToCsv(data.preferred_occupations));
      setReligionsText(listToCsv(data.preferred_religions));
      setCommunitiesText(listToCsv(data.preferred_communities));
    } catch (err) {
      showToast(extractApiErrorMessage(err, 'Unable to load partner preferences.'), 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadPreferences();
  }, [loadPreferences]);

  const toggleSelection = (
    field: 'preferred_marital_statuses' | 'preferred_diets',
    value: string,
  ) => {
    setPref((prev) => {
      if (!prev) return prev;
      const current = prev[field];
      const next = current.includes(value)
        ? current.filter((item) => item !== value)
        : [...current, value];
      return { ...prev, [field]: next };
    });
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pref) return;
    setError('');

    if (pref.min_age > pref.max_age) {
      setError('Minimum preferred age cannot exceed maximum age.');
      return;
    }
    if (pref.min_height_cm > pref.max_height_cm) {
      setError('Minimum preferred height cannot exceed maximum height.');
      return;
    }

    setSaving(true);
    try {
      const updated = await profileService.updateMyPreferences({
        min_age: pref.min_age,
        max_age: pref.max_age,
        min_height_cm: pref.min_height_cm,
        max_height_cm: pref.max_height_cm,
        preferred_marital_statuses: pref.preferred_marital_statuses,
        preferred_diets: pref.preferred_diets,
        preferred_locations: csvToList(locationsText),
        preferred_educations: csvToList(educationsText),
        preferred_occupations: csvToList(occupationsText),
        preferred_religions: csvToList(religionsText),
        preferred_communities: csvToList(communitiesText),
      });
      setPref(updated);
      showToast('Partner preferences saved! Match scores updated.', 'success');
    } catch (err) {
      setError(extractApiErrorMessage(err, 'Unable to save preferences.'));
    } finally {
      setSaving(false);
    }
  };

  if (loading || !pref) {
    return (
      <div className="container page-section">
        <LoadingSpinner label="Loading partner preferences..." />
      </div>
    );
  }

  return (
    <div className="container page-section">
      <div className="page-header">
        <div>
          <h1>
            <SlidersHorizontal size={22} style={{ verticalAlign: 'text-bottom', marginRight: '0.45rem' }} />
            Partner Preferences
          </h1>
          <p className="page-subtitle">
            Customize the criteria used to rank your recommended compatibility matches.
          </p>
        </div>
        <Link to="/matches" className="btn btn-secondary">
          View Recommended Matches
        </Link>
      </div>

      {error && <div className="alert alert-error">{error}</div>}

      <form onSubmit={handleSave} className="card">
        <div className="card-body">
          <div className="form-grid-2">
            <div className="form-group">
              <label className="form-label" htmlFor="pref-min-age">Minimum Age</label>
              <input
                id="pref-min-age"
                type="number"
                min={18}
                max={80}
                className="form-input"
                value={pref.min_age}
                onChange={(e) => setPref({ ...pref, min_age: Number(e.target.value || 18) })}
              />
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="pref-max-age">Maximum Age</label>
              <input
                id="pref-max-age"
                type="number"
                min={18}
                max={80}
                className="form-input"
                value={pref.max_age}
                onChange={(e) => setPref({ ...pref, max_age: Number(e.target.value || 35) })}
              />
            </div>
          </div>

          <div className="form-grid-2">
            <div className="form-group">
              <label className="form-label" htmlFor="pref-min-height">Minimum Height (cm)</label>
              <input
                id="pref-min-height"
                type="number"
                min={120}
                max={220}
                className="form-input"
                value={pref.min_height_cm}
                onChange={(e) => setPref({ ...pref, min_height_cm: Number(e.target.value || 150) })}
              />
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="pref-max-height">Maximum Height (cm)</label>
              <input
                id="pref-max-height"
                type="number"
                min={120}
                max={220}
                className="form-input"
                value={pref.max_height_cm}
                onChange={(e) => setPref({ ...pref, max_height_cm: Number(e.target.value || 190) })}
              />
            </div>
          </div>

          <div className="form-group">
            <span className="form-label">Preferred Marital Status</span>
            <div className="chip-check-grid">
              {MARITAL_OPTIONS.map((opt) => (
                <label key={opt.value} className="checkbox-row">
                  <input
                    type="checkbox"
                    checked={pref.preferred_marital_statuses.includes(opt.value)}
                    onChange={() => toggleSelection('preferred_marital_statuses', opt.value)}
                  />
                  <span>{opt.label}</span>
                </label>
              ))}
            </div>
          </div>

          <div className="form-group">
            <span className="form-label">Preferred Diets</span>
            <div className="chip-check-grid">
              {DIET_OPTIONS.map((opt) => (
                <label key={opt.value} className="checkbox-row">
                  <input
                    type="checkbox"
                    checked={pref.preferred_diets.includes(opt.value)}
                    onChange={() => toggleSelection('preferred_diets', opt.value)}
                  />
                  <span>{opt.label}</span>
                </label>
              ))}
            </div>
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="pref-locations">Preferred Cities / States (comma-separated)</label>
            <input
              id="pref-locations"
              type="text"
              className="form-input"
              placeholder="Bengaluru, Pune, Mumbai, New Delhi"
              value={locationsText}
              onChange={(e) => setLocationsText(e.target.value)}
            />
          </div>

          <div className="form-grid-2">
            <div className="form-group">
              <label className="form-label" htmlFor="pref-educations">Preferred Educations (comma-separated)</label>
              <input
                id="pref-educations"
                type="text"
                className="form-input"
                placeholder="B.Tech, M.Tech, MBA, MD"
                value={educationsText}
                onChange={(e) => setEducationsText(e.target.value)}
              />
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="pref-occupations">Preferred Occupations (comma-separated)</label>
              <input
                id="pref-occupations"
                type="text"
                className="form-input"
                placeholder="Engineer, Architect, Doctor, Product"
                value={occupationsText}
                onChange={(e) => setOccupationsText(e.target.value)}
              />
            </div>
          </div>

          <div className="form-grid-2">
            <div className="form-group">
              <label className="form-label" htmlFor="pref-religions">Preferred Religions (Optional, comma-separated)</label>
              <input
                id="pref-religions"
                type="text"
                className="form-input"
                value={religionsText}
                onChange={(e) => setReligionsText(e.target.value)}
              />
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="pref-communities">Preferred Communities (Optional, comma-separated)</label>
              <input
                id="pref-communities"
                type="text"
                className="form-input"
                value={communitiesText}
                onChange={(e) => setCommunitiesText(e.target.value)}
              />
            </div>
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '1rem' }}>
            <button type="submit" className="btn btn-primary" disabled={saving}>
              <Check size={16} /> {saving ? 'Saving...' : 'Save Partner Preferences'}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
};
