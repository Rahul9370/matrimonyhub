import React, { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Ban, ShieldAlert, UserCheck, Trash2 } from 'lucide-react';
import { LoadingSpinner } from '../components/LoadingSpinner';
import { Modal } from '../components/Modal';
import { useAuth } from '../hooks/useAuth';
import { useToast } from '../hooks/useToast';
import { extractApiErrorMessage } from '../services/apiClient';
import { authService } from '../services/authService';
import { interactionService } from '../services/interactionService';
import type { BlockedProfile } from '../types/api';
import { formatGender, formatProfileFor } from '../utils/formatters';

export const SettingsPage: React.FC = () => {
  const { user, logout } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [blocks, setBlocks] = useState<BlockedProfile[]>([]);
  const [loadingBlocks, setLoadingBlocks] = useState(true);
  const [unblockingId, setUnblockingId] = useState<string | null>(null);

  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deletePassword, setDeletePassword] = useState('');
  const [deleteReason, setDeleteReason] = useState('');
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState('');

  const loadBlocks = useCallback(async () => {
    try {
      const data = await interactionService.getBlockedProfiles();
      setBlocks(data);
    } catch (err) {
      showToast(extractApiErrorMessage(err), 'error');
    } finally {
      setLoadingBlocks(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadBlocks();
  }, [loadBlocks]);

  const handleUnblock = async (blockedUserId: string, name: string) => {
    setUnblockingId(blockedUserId);
    try {
      await interactionService.unblockUser(blockedUserId);
      setBlocks((prev) => prev.filter((b) => b.blocked_user !== blockedUserId));
      showToast(`Unblocked ${name}.`, 'success');
    } catch (err) {
      showToast(extractApiErrorMessage(err), 'error');
    } finally {
      setUnblockingId(null);
    }
  };

  const handleDeactivateAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    setDeleteError('');
    if (!deletePassword) {
      setDeleteError('Please enter your current password to confirm deactivation.');
      return;
    }
    setDeleting(true);
    try {
      const res = await authService.deleteAccount({
        password: deletePassword,
        reason: deleteReason.trim(),
      });
      navigate('/', { replace: true });
      await logout();
      showToast(res.detail, 'info');
    } catch (err) {
      setDeleteError(extractApiErrorMessage(err, 'Unable to deactivate account.'));
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="container page-section">
      <div className="page-header">
        <div>
          <h1>Account &amp; Safety Settings</h1>
          <p className="page-subtitle">Manage your registered account details, blocked members, and account status.</p>
        </div>
        <Link to="/profile/edit" className="btn btn-secondary">
          Manage Profile &amp; Privacy
        </Link>
      </div>

      <div className="settings-grid">
        {/* Account Overview */}
        <section className="card">
          <div className="card-body">
            <h2 style={{ fontSize: '1.25rem', marginBottom: '1rem' }}>
              <UserCheck size={18} style={{ verticalAlign: 'text-bottom', marginRight: '0.4rem' }} />
              Account Summary
            </h2>
            {user && (
              <dl className="detail-dl">
                <div>
                  <dt>Full Name</dt>
                  <dd>{user.full_name}</dd>
                </div>
                <div>
                  <dt>Email</dt>
                  <dd>{user.email}</dd>
                </div>
                <div>
                  <dt>Mobile</dt>
                  <dd>{user.mobile_number}</dd>
                </div>
                <div>
                  <dt>Profile For</dt>
                  <dd>{formatProfileFor(user.profile_for)}</dd>
                </div>
                <div>
                  <dt>Gender &amp; Age</dt>
                  <dd>{formatGender(user.gender)}, {user.age} years</dd>
                </div>
                <div>
                  <dt>Marriageable Age Policy</dt>
                  <dd>
                    {user.meets_marriageable_age ? (
                      <span className="badge badge-success">Eligible ({user.minimum_marriageable_age}+ yrs)</span>
                    ) : (
                      <span className="badge badge-warning">
                        Eligible at {user.minimum_marriageable_age} yrs before publishing
                      </span>
                    )}
                  </dd>
                </div>
              </dl>
            )}
          </div>
        </section>

        {/* Blocked Users */}
        <section className="card">
          <div className="card-body">
            <h2 style={{ fontSize: '1.25rem', marginBottom: '1rem' }}>
              <Ban size={18} style={{ verticalAlign: 'text-bottom', marginRight: '0.4rem' }} />
              Blocked Profiles ({blocks.length})
            </h2>
            {loadingBlocks ? (
              <LoadingSpinner label="Loading blocked accounts..." />
            ) : blocks.length === 0 ? (
              <p className="form-hint" style={{ margin: 0 }}>
                You have not blocked any member profiles. Blocking a member immediately hides your profile and prevents
                interests or messaging.
              </p>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                {blocks.map((block) => (
                  <div
                    key={block.id}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: '0.75rem',
                      padding: '0.75rem 0.9rem',
                      border: '1px solid var(--color-border)',
                      borderRadius: 'var(--radius-sm)',
                    }}
                  >
                    <div>
                      <div style={{ fontWeight: 600 }}>{block.blocked_name}</div>
                      {block.reason && <div className="form-hint">{block.reason}</div>}
                    </div>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      disabled={unblockingId === block.blocked_user}
                      onClick={() => handleUnblock(block.blocked_user, block.blocked_name)}
                    >
                      {unblockingId === block.blocked_user ? 'Unblocking...' : 'Unblock'}
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
      </div>

      {/* Danger Zone */}
      <section className="card" style={{ marginTop: '1.5rem', borderColor: 'var(--color-danger-border)' }}>
        <div className="card-body" style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '1rem' }}>
          <div>
            <h2 style={{ fontSize: '1.2rem', color: 'var(--color-danger)', marginBottom: '0.3rem' }}>
              <ShieldAlert size={18} style={{ verticalAlign: 'text-bottom', marginRight: '0.4rem' }} />
              Deactivate &amp; Request Account Deletion
            </h2>
            <p className="form-hint" style={{ margin: 0 }}>
              Deactivating hides your matrimonial profile immediately and signs you out across all sessions.
            </p>
          </div>
          <button type="button" className="btn btn-danger" onClick={() => setDeleteOpen(true)}>
            <Trash2 size={15} /> Deactivate Account
          </button>
        </div>
      </section>

      <Modal
        isOpen={deleteOpen}
        title="Confirm Account Deactivation"
        onClose={() => setDeleteOpen(false)}
      >
        <form onSubmit={handleDeactivateAccount}>
          <p style={{ color: 'var(--color-text-secondary)', fontSize: '0.92rem' }}>
            Please verify your password to deactivate your account and schedule deletion.
          </p>
          {deleteError && <div className="alert alert-error">{deleteError}</div>}
          <div className="form-group">
            <label className="form-label" htmlFor="del-password">Current Password</label>
            <input
              id="del-password"
              type="password"
              className="form-input"
              value={deletePassword}
              onChange={(e) => setDeletePassword(e.target.value)}
              required
            />
          </div>
          <div className="form-group">
            <label className="form-label" htmlFor="del-reason">Reason (optional)</label>
            <input
              id="del-reason"
              type="text"
              className="form-input"
              placeholder="e.g., Found a match, taking a break"
              value={deleteReason}
              onChange={(e) => setDeleteReason(e.target.value)}
            />
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.6rem', marginTop: '1rem' }}>
            <button type="button" className="btn btn-secondary" onClick={() => setDeleteOpen(false)}>
              Cancel
            </button>
            <button type="submit" className="btn btn-danger" disabled={deleting}>
              {deleting ? 'Deactivating...' : 'Confirm Deactivation'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
