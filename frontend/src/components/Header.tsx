import React, { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { HeartHandshake, Menu, X, ShieldCheck, LogOut, User as UserIcon } from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import { APP_BRAND_NAME } from '../utils/formatters';
import { NotificationBell } from './NotificationBell';

export const Header: React.FC = () => {
  const { isAuthenticated, isAdmin, user, logout } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const navigate = useNavigate();

  const handleLogout = async () => {
    await logout();
    setMobileOpen(false);
    navigate('/');
  };

  const navItems = isAuthenticated
    ? [
        { to: '/dashboard', label: 'Dashboard' },
        { to: '/matches', label: 'Matches' },
        { to: '/search', label: 'Search' },
        { to: '/interests', label: 'Interests' },
        { to: '/shortlist', label: 'Shortlist' },
        { to: '/messages', label: 'Messages' },
      ]
    : [];

  return (
    <header className="site-header">
      <div className="container header-inner">
        <Link to={isAuthenticated ? '/dashboard' : '/'} className="brand-mark">
          <span className="brand-emblem" aria-hidden="true">
            <HeartHandshake size={20} />
          </span>
          <span>{APP_BRAND_NAME}</span>
        </Link>

        {isAuthenticated && (
          <nav className="header-nav" aria-label="Primary navigation">
            {navItems.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
              >
                {item.label}
              </NavLink>
            ))}
            {isAdmin && (
              <NavLink
                to="/admin"
                className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
              >
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.25rem' }}>
                  <ShieldCheck size={14} /> Admin
                </span>
              </NavLink>
            )}
          </nav>
        )}

        <div className="header-actions">
          {isAuthenticated ? (
            <>
              <NotificationBell />
              <div className="header-actions-desktop" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <Link to="/profile/edit" className="btn btn-secondary btn-sm">
                  <UserIcon size={15} />
                  <span>{user?.full_name.split(' ')[0] || 'My Profile'}</span>
                </Link>
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={handleLogout}
                  aria-label="Sign out"
                >
                  <LogOut size={15} /> Logout
                </button>
              </div>
            </>
          ) : (
            <div className="header-actions-desktop" style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
              <Link to="/login" className="btn btn-ghost btn-sm">
                Sign In
              </Link>
              <Link to="/register" className="btn btn-primary btn-sm">
                Register Free
              </Link>
            </div>
          )}

          <button
            type="button"
            className="mobile-menu-btn"
            onClick={() => setMobileOpen((v) => !v)}
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileOpen}
          >
            {mobileOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <div className="mobile-drawer" role="navigation" aria-label="Mobile navigation">
          {isAuthenticated ? (
            <>
              {navItems.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
                  onClick={() => setMobileOpen(false)}
                >
                  {item.label}
                </NavLink>
              ))}
              <NavLink
                to="/profile/edit"
                className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
                onClick={() => setMobileOpen(false)}
              >
                Edit Profile & Privacy
              </NavLink>
              <NavLink
                to="/preferences"
                className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
                onClick={() => setMobileOpen(false)}
              >
                Partner Preferences
              </NavLink>
              <NavLink
                to="/notifications"
                className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
                onClick={() => setMobileOpen(false)}
              >
                Notifications
              </NavLink>
              <NavLink
                to="/settings"
                className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
                onClick={() => setMobileOpen(false)}
              >
                Account & Safety Settings
              </NavLink>
              {isAdmin && (
                <NavLink
                  to="/admin"
                  className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
                  onClick={() => setMobileOpen(false)}
                >
                  Admin Moderation
                </NavLink>
              )}
              <button type="button" className="btn btn-secondary btn-sm" onClick={handleLogout} style={{ marginTop: '0.5rem' }}>
                <LogOut size={15} /> Sign Out
              </button>
            </>
          ) : (
            <>
              <Link to="/login" className="btn btn-secondary" onClick={() => setMobileOpen(false)}>
                Sign In
              </Link>
              <Link to="/register" className="btn btn-primary" onClick={() => setMobileOpen(false)}>
                Register Free
              </Link>
            </>
          )}
        </div>
      )}
    </header>
  );
};
