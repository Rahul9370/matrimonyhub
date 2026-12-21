import React, { useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { Eye, EyeOff, Lock, ShieldCheck } from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import { useToast } from '../hooks/useToast';
import { extractApiErrorMessage } from '../services/apiClient';
import { APP_BRAND_NAME } from '../utils/formatters';

function getSafeRedirectPath(rawPath: string | null | undefined, fallback: string): string {
  if (!rawPath || !rawPath.startsWith('/') || rawPath.startsWith('//')) {
    return fallback;
  }
  return rawPath;
}

export const LoginPage: React.FC = () => {
  const { login } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();

  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const stateFrom = (location.state as { from?: string } | null)?.from;
  const queryNext = searchParams.get('next');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!identifier.trim() || !password) {
      setError('Please enter your email or mobile number and password.');
      return;
    }

    setSubmitting(true);
    try {
      const user = await login({ identifier: identifier.trim(), password });
      showToast(`Welcome back, ${user.full_name.split(' ')[0]}!`, 'success');
      const defaultTarget = user.role === 'ADMIN' ? '/admin' : '/dashboard';
      const destination = getSafeRedirectPath(queryNext || stateFrom, defaultTarget);
      navigate(destination, { replace: true });
    } catch (err) {
      setError(extractApiErrorMessage(err, 'Invalid login credentials.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="container auth-page">
      <div className="auth-card">
        <div className="auth-card-header">
          <span className="badge badge-primary" style={{ marginBottom: '0.6rem' }}>
            <Lock size={12} /> Secure Member Sign In
          </span>
          <h1>Sign in to {APP_BRAND_NAME}</h1>
          <p className="page-subtitle">
            Access your matches, interests, and private conversations using your registered email or mobile number.
          </p>
        </div>

        {error && (
          <div className="alert alert-error" role="alert">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} noValidate>
          <div className="form-group">
            <label className="form-label" htmlFor="login-identifier">
              Email Address or Mobile Number
            </label>
            <input
              id="login-identifier"
              name="identifier"
              type="text"
              autoComplete="username"
              className="form-input"
              placeholder="name@example.com or +919876543210"
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              required
            />
          </div>

          <div className="form-group">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <label className="form-label" htmlFor="login-password">
                Password
              </label>
              <Link to="/forgot-password" style={{ fontSize: '0.84rem', fontWeight: 600 }}>
                Forgot password?
              </Link>
            </div>
            <div className="password-field-wrap">
              <input
                id="login-password"
                name="password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                className="form-input"
                placeholder="Enter your password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
              <button
                type="button"
                className="password-toggle-btn"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
              </button>
            </div>
          </div>

          <button type="submit" className="btn btn-primary btn-lg" style={{ width: '100%' }} disabled={submitting}>
            {submitting ? 'Signing in...' : 'Sign In'}
          </button>
        </form>

        <div className="auth-card-footer">
          <span>New to {APP_BRAND_NAME}?</span>{' '}
          <Link to="/register" style={{ fontWeight: 600 }}>
            Create a free matrimonial profile
          </Link>
        </div>

        <div className="auth-security-note">
          <ShieldCheck size={16} aria-hidden="true" />
          <span>Sessions use short-lived in-memory access tokens and HttpOnly refresh cookies.</span>
        </div>
      </div>
    </div>
  );
};
