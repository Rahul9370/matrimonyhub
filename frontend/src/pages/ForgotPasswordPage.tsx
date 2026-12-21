import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { KeyRound } from 'lucide-react';
import { useToast } from '../hooks/useToast';
import { extractApiErrorMessage } from '../services/apiClient';
import { authService } from '../services/authService';

export const ForgotPasswordPage: React.FC = () => {
  const { showToast } = useToast();
  const [step, setStep] = useState<'request' | 'confirm'>('request');

  const [email, setEmail] = useState('');
  const [uid, setUid] = useState('');
  const [token, setToken] = useState('');
  const [newPassword, setNewPassword] = useState('');

  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const handleRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setMessage('');
    if (!email.trim()) {
      setError('Please enter your registered email address.');
      return;
    }
    setBusy(true);
    try {
      const res = await authService.requestPasswordReset(email.trim());
      setMessage(res.detail);
      setStep('confirm');
    } catch (err) {
      setError(extractApiErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const handleConfirm = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setMessage('');
    if (!uid.trim() || !token.trim() || newPassword.length < 10) {
      setError('Provide the UID, reset token, and a new password of at least 10 characters.');
      return;
    }
    setBusy(true);
    try {
      const res = await authService.confirmPasswordReset({
        uid: uid.trim(),
        token: token.trim(),
        new_password: newPassword,
      });
      showToast(res.detail, 'success');
      setMessage(res.detail);
    } catch (err) {
      setError(extractApiErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="container auth-page">
      <div className="auth-card">
        <div className="auth-card-header">
          <span className="badge badge-primary" style={{ marginBottom: '0.6rem' }}>
            <KeyRound size={12} /> Account Recovery
          </span>
          <h1>Reset Your Password</h1>
          <p className="page-subtitle">
            Request reset credentials for your email address or enter your confirmation token below.
          </p>
        </div>

        <div className="tab-bar" style={{ marginBottom: '1.25rem' }}>
          <button
            type="button"
            className={`tab-btn ${step === 'request' ? 'active' : ''}`}
            onClick={() => setStep('request')}
          >
            1. Request Reset
          </button>
          <button
            type="button"
            className={`tab-btn ${step === 'confirm' ? 'active' : ''}`}
            onClick={() => setStep('confirm')}
          >
            2. Confirm New Password
          </button>
        </div>

        {error && <div className="alert alert-error">{error}</div>}
        {message && <div className="alert alert-success">{message}</div>}

        {step === 'request' ? (
          <form onSubmit={handleRequest}>
            <div className="form-group">
              <label className="form-label" htmlFor="reset-email">
                Registered Email Address
              </label>
              <input
                id="reset-email"
                type="email"
                className="form-input"
                placeholder="name@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>
            <button type="submit" className="btn btn-primary" style={{ width: '100%' }} disabled={busy}>
              {busy ? 'Dispatching...' : 'Send Reset Instructions'}
            </button>
          </form>
        ) : (
          <form onSubmit={handleConfirm}>
            <div className="form-group">
              <label className="form-label" htmlFor="reset-uid">UID</label>
              <input
                id="reset-uid"
                type="text"
                className="form-input"
                value={uid}
                onChange={(e) => setUid(e.target.value)}
                required
              />
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="reset-token">Reset Token</label>
              <input
                id="reset-token"
                type="text"
                className="form-input"
                value={token}
                onChange={(e) => setToken(e.target.value)}
                required
              />
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="reset-new-password">New Password (min 10 chars)</label>
              <input
                id="reset-new-password"
                type="password"
                className="form-input"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                required
              />
            </div>
            <button type="submit" className="btn btn-primary" style={{ width: '100%' }} disabled={busy}>
              {busy ? 'Resetting...' : 'Reset Password'}
            </button>
          </form>
        )}

        <div className="auth-card-footer">
          <Link to="/login" style={{ fontWeight: 600 }}>
            Back to Sign In
          </Link>
        </div>
      </div>
    </div>
  );
};
