import React from 'react';
import { Link } from 'react-router-dom';
import { APP_BRAND_NAME } from '../utils/formatters';

export const Footer: React.FC = () => (
  <footer className="site-footer">
    <div className="container">
      <div className="footer-grid">
        <div>
          <h3 style={{ color: '#ffffff', marginBottom: '0.6rem' }}>{APP_BRAND_NAME}</h3>
          <p style={{ fontSize: '0.9rem', color: '#d0c4bd', maxWidth: 340 }}>
            A privacy-first Indian matrimonial and marriage bureau platform built for meaningful, family-trusted
            lifelong partnerships.
          </p>
        </div>

        <div>
          <div className="footer-heading">Explore</div>
          <ul className="footer-links">
            <li><Link to="/search">Browse Profiles</Link></li>
            <li><Link to="/matches">Recommended Matches</Link></li>
            <li><Link to="/register">Create Free Profile</Link></li>
          </ul>
        </div>

        <div>
          <div className="footer-heading">Trust & Privacy</div>
          <ul className="footer-links">
            <li><Link to="/profile/edit">Privacy Controls</Link></li>
            <li><Link to="/settings">Blocked & Safety</Link></li>
            <li><Link to="/forgot-password">Account Recovery</Link></li>
          </ul>
        </div>

        <div>
          <div className="footer-heading">Platform Standards</div>
          <ul className="footer-links">
            <li>Adults 18+ Verification Policy</li>
            <li>Consent-Based Contact Sharing</li>
            <li>Moderation & Audit Trails</li>
          </ul>
        </div>
      </div>

      <div className="footer-bottom">
        <span>© {new Date().getFullYear()} {APP_BRAND_NAME}. Original matrimonial software implementation.</span>
        <span>
          Compatibility percentages reflect preference alignment only and do not guarantee marriage compatibility.
        </span>
      </div>
    </div>
  </footer>
);
