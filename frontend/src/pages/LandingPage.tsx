import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  CheckCircle2,
  Lock,
  Search,
  ShieldCheck,
  Sparkles,
  Users,
} from 'lucide-react';
import { LoadingSpinner } from '../components/LoadingSpinner';
import { ProfileCard } from '../components/ProfileCard';
import { useAuth } from '../hooks/useAuth';
import { profileService } from '../services/profileService';
import type { PublicProfileCard } from '../types/api';
import { APP_BRAND_NAME } from '../utils/formatters';

export const LandingPage: React.FC = () => {
  const { isAuthenticated } = useAuth();
  const navigate = useNavigate();

  const [featured, setFeatured] = useState<PublicProfileCard[]>([]);
  const [loadingFeatured, setLoadingFeatured] = useState(true);
  const [featuredUnavailable, setFeaturedUnavailable] = useState(false);

  const [lookingFor, setLookingFor] = useState('FEMALE');
  const [minAge, setMinAge] = useState('24');
  const [maxAge, setMaxAge] = useState('32');
  const [location, setLocation] = useState('');

  useEffect(() => {
    let active = true;
    profileService
      .getFeatured()
      .then((data) => {
        if (active) {
          setFeatured(data);
          setFeaturedUnavailable(false);
        }
      })
      .catch(() => {
        if (active) {
          setFeatured([]);
          setFeaturedUnavailable(true);
        }
      })
      .finally(() => {
        if (active) setLoadingFeatured(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleQuickSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const params = new URLSearchParams();
    if (lookingFor) params.set('gender', lookingFor);
    if (minAge) params.set('min_age', minAge);
    if (maxAge) params.set('max_age', maxAge);
    if (location.trim()) params.set('location', location.trim());
    const target = `/search?${params.toString()}`;
    if (isAuthenticated) {
      navigate(target);
    } else {
      navigate(`/login?next=${encodeURIComponent(target)}`);
    }
  };

  return (
    <div className="landing-page">
      {/* Hero Section */}
      <section className="hero-section">
        <div className="container hero-grid">
          <div className="hero-copy">
            <span className="hero-kicker">
              <ShieldCheck size={15} aria-hidden="true" /> Trusted Indian Marriage Bureau & Matrimony
            </span>
            <h1>Where Thoughtful Families &amp; Meaningful Partnerships Begin</h1>
            <p className="hero-lead">
              {APP_BRAND_NAME} brings together privacy-first biodata profiles, transparent partner
              compatibility, and consent-based introductions for adults seeking a respectful, lifelong
              commitment.
            </p>

            <div className="hero-cta-row">
              {isAuthenticated ? (
                <>
                  <Link to="/matches" className="btn btn-primary btn-lg">
                    Explore Recommended Matches <ArrowRight size={18} />
                  </Link>
                  <Link to="/dashboard" className="btn btn-secondary btn-lg">
                    Go to Dashboard
                  </Link>
                </>
              ) : (
                <>
                  <Link to="/register" className="btn btn-primary btn-lg">
                    Create Free Profile <ArrowRight size={18} />
                  </Link>
                  <Link to="/login" className="btn btn-secondary btn-lg">
                    Member Sign In
                  </Link>
                </>
              )}
            </div>

            <div className="hero-trust-row">
              <span><CheckCircle2 size={16} /> 18+ Adult Account Verification</span>
              <span><Lock size={16} /> Permission-Gated Photos &amp; Contacts</span>
              <span><Sparkles size={16} /> Transparent Preference Matching</span>
            </div>
          </div>

          <div className="hero-visual">
            <div className="hero-image-frame">
              <img
                src={`${import.meta.env.BASE_URL}hero-matrimony.jpg`}
                alt="Joyful Indian couple celebrating a traditional matrimonial partnership"
              />
            </div>
          </div>
        </div>

        {/* Quick Search Bar */}
        <div className="container">
          <form className="quick-search-card" onSubmit={handleQuickSearch} aria-label="Quick partner search">
            <div className="quick-search-grid">
              <div className="form-group" style={{ marginBottom: 0 }}>
                <label className="form-label" htmlFor="qs-gender">I&apos;m looking for</label>
                <select
                  id="qs-gender"
                  className="form-select"
                  value={lookingFor}
                  onChange={(e) => setLookingFor(e.target.value)}
                >
                  <option value="FEMALE">Bride (Female)</option>
                  <option value="MALE">Groom (Male)</option>
                  <option value="OTHER">Any / Other</option>
                </select>
              </div>

              <div className="form-group" style={{ marginBottom: 0 }}>
                <label className="form-label" htmlFor="qs-min-age">Min Age</label>
                <input
                  id="qs-min-age"
                  type="number"
                  min={18}
                  max={80}
                  className="form-input"
                  value={minAge}
                  onChange={(e) => setMinAge(e.target.value)}
                />
              </div>

              <div className="form-group" style={{ marginBottom: 0 }}>
                <label className="form-label" htmlFor="qs-max-age">Max Age</label>
                <input
                  id="qs-max-age"
                  type="number"
                  min={18}
                  max={80}
                  className="form-input"
                  value={maxAge}
                  onChange={(e) => setMaxAge(e.target.value)}
                />
              </div>

              <div className="form-group" style={{ marginBottom: 0 }}>
                <label className="form-label" htmlFor="qs-location">City or State</label>
                <input
                  id="qs-location"
                  type="text"
                  className="form-input"
                  placeholder="e.g., Bengaluru, Pune, Delhi"
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                />
              </div>

              <button type="submit" className="btn btn-accent quick-search-submit">
                <Search size={17} /> Find Matches
              </button>
            </div>
          </form>
        </div>
      </section>

      {/* Value Pillars */}
      <section className="page-section">
        <div className="container">
          <div className="section-heading-center">
            <h2>Built on Dignity, Consent, and Real Compatibility</h2>
            <p>
              Unlike generic directories, every contact detail, photograph, and conversation is protected by explicit
              member consent.
            </p>
          </div>

          <div className="pillars-grid">
            <article className="pillar-card">
              <div className="pillar-icon"><Lock size={22} /></div>
              <h3>Strict Privacy Controls</h3>
              <p>
                Decide whether your photographs and contact information are visible to registered members or unlocked
                strictly after you accept an interest request.
              </p>
            </article>

            <article className="pillar-card">
              <div className="pillar-icon"><Sparkles size={22} /></div>
              <h3>Explainable Compatibility</h3>
              <p>
                See exactly why a profile matches your partner criteria—age, city, education, profession, height, and
                lifestyle—with clear preference alignment scores.
              </p>
            </article>

            <article className="pillar-card">
              <div className="pillar-icon"><Users size={22} /></div>
              <h3>Mutual-Consent Messaging</h3>
              <p>
                Direct messaging opens only when both families or individuals mutually accept an interest, keeping
                unwanted outreach out of your inbox.
              </p>
            </article>
          </div>
        </div>
      </section>

      {/* Featured Member Profiles */}
      <section className="page-section featured-band">
        <div className="container">
          <div className="page-header">
            <div>
              <h2>Featured Verified Profiles</h2>
              <p className="page-subtitle">
                A glimpse of active member profiles currently open to registered introductions.
              </p>
            </div>
            <Link to={isAuthenticated ? '/search' : '/register'} className="btn btn-secondary">
              {isAuthenticated ? 'Browse All Profiles' : 'Register to Connect'}
            </Link>
          </div>

          {loadingFeatured ? (
            <LoadingSpinner label="Loading featured profiles..." />
          ) : featuredUnavailable ? (
            <div className="alert alert-info">
              Featured profiles are currently unavailable while connecting to the directory service. Register or sign in
              once the API server is running.
            </div>
          ) : featured.length === 0 ? (
            <div className="alert alert-info">
              No public featured profiles are listed right now. Create your profile to be discovered by compatible
              members.
            </div>
          ) : (
            <div className="cards-grid">
              {featured.map((profile) => (
                <ProfileCard key={profile.id} profile={profile} isGuestPreview={!isAuthenticated} />
              ))}
            </div>
          )}
        </div>
      </section>

      {/* How It Works */}
      <section className="page-section">
        <div className="container">
          <div className="section-heading-center">
            <h2>Your Journey in Four Simple Steps</h2>
            <p>Thoughtfully guided from profile creation to respectful family conversations.</p>
          </div>

          <div className="steps-grid">
            {[
              {
                step: '01',
                title: 'Create Account',
                desc: 'Register for yourself, a son, daughter, or sibling with verified adult eligibility.',
              },
              {
                step: '02',
                title: 'Complete Biodata',
                desc: 'Share education, career, family values, lifestyle, and choose your exact privacy levels.',
              },
              {
                step: '03',
                title: 'Review Matches',
                desc: 'Browse ranked recommendations and filter by city, profession, age, height, or diet.',
              },
              {
                step: '04',
                title: 'Connect Safely',
                desc: 'Send interests, shortlist favorites, and unlock private messaging upon mutual acceptance.',
              },
            ].map((item) => (
              <div key={item.step} className="step-card">
                <span className="step-number">{item.step}</span>
                <h3>{item.title}</h3>
                <p>{item.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
};
