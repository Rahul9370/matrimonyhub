import React, { useCallback, useEffect, useState } from 'react';
import { ShieldCheck } from 'lucide-react';
import { LoadingSpinner } from '../components/LoadingSpinner';
import { Modal } from '../components/Modal';
import { useAuth } from '../hooks/useAuth';
import { useToast } from '../hooks/useToast';
import { adminService } from '../services/adminService';
import { extractApiErrorMessage } from '../services/apiClient';
import type {
  AdminAuditLog,
  AdminProfileModeration,
  AdminReport,
  AdminStats,
  AdminUser,
  ModerationStatus,
} from '../types/api';
import { formatRelativeDate } from '../utils/formatters';

type AdminTab = 'profiles' | 'reports' | 'users' | 'audit';

export const AdminDashboardPage: React.FC = () => {
  const { user: currentUser } = useAuth();
  const { showToast } = useToast();

  const [activeTab, setActiveTab] = useState<AdminTab>('profiles');
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [profiles, setProfiles] = useState<AdminProfileModeration[]>([]);
  const [reports, setReports] = useState<AdminReport[]>([]);
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [auditLogs, setAuditLogs] = useState<AdminAuditLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);

  const [selectedReport, setSelectedReport] = useState<AdminReport | null>(null);
  const [reportStatus, setReportStatus] = useState<'UNDER_REVIEW' | 'RESOLVED' | 'DISMISSED'>('RESOLVED');
  const [resolutionNotes, setResolutionNotes] = useState('');
  const [suspendReported, setSuspendReported] = useState(false);

  const loadAdminData = useCallback(async () => {
    setLoading(true);
    try {
      const [statsRes, profilesRes, reportsRes, usersRes, logsRes] = await Promise.all([
        adminService.getStats(),
        adminService.getProfiles(),
        adminService.getReports(),
        adminService.getUsers(),
        adminService.getAuditLogs(),
      ]);
      setStats(statsRes);
      setProfiles(profilesRes);
      setReports(reportsRes);
      setUsers(usersRes);
      setAuditLogs(logsRes);
    } catch (err) {
      showToast(extractApiErrorMessage(err, 'Unable to load administration data.'), 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadAdminData();
  }, [loadAdminData]);

  const handleModerateProfile = async (profileId: string, decision: ModerationStatus) => {
    setBusyId(profileId);
    try {
      const updated = await adminService.moderateProfile(
        profileId,
        decision,
        decision === 'REJECTED' ? 'Please update profile details to meet platform guidelines.' : '',
      );
      setProfiles((prev) => prev.map((p) => (p.id === profileId ? updated : p)));
      showToast(`Profile marked as ${decision}.`, 'success');
    } catch (err) {
      showToast(extractApiErrorMessage(err), 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleUserStatus = async (userId: string, action: 'suspend' | 'activate') => {
    setBusyId(userId);
    try {
      const updated = await adminService.updateUserStatus(userId, action);
      setUsers((prev) => prev.map((u) => (u.id === userId ? updated : u)));
      showToast(`User account ${action}d.`, 'success');
    } catch (err) {
      showToast(extractApiErrorMessage(err), 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleResolveReport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedReport) return;
    setBusyId(selectedReport.id);
    try {
      const updated = await adminService.resolveReport(selectedReport.id, {
        status: reportStatus,
        resolution_notes: resolutionNotes.trim(),
        suspend_reported_user: suspendReported,
      });
      setReports((prev) => prev.map((r) => (r.id === selectedReport.id ? updated : r)));
      setSelectedReport(null);
      setResolutionNotes('');
      setSuspendReported(false);
      await loadAdminData();
      showToast('Report updated.', 'success');
    } catch (err) {
      showToast(extractApiErrorMessage(err), 'error');
    } finally {
      setBusyId(null);
    }
  };

  if (loading) {
    return (
      <div className="container page-section">
        <LoadingSpinner label="Loading moderation console..." />
      </div>
    );
  }

  return (
    <div className="container page-section">
      <div className="page-header">
        <div>
          <span className="badge badge-primary" style={{ marginBottom: '0.45rem' }}>
            <ShieldCheck size={13} /> Restricted Administrator Console
          </span>
          <h1>Platform Moderation &amp; Governance</h1>
          <p className="page-subtitle">
            Review profile moderation queue, resolve member safety reports, manage accounts, and audit security logs.
          </p>
        </div>
      </div>

      {stats && (
        <div className="stats-grid">
          <div className="stat-card">
            <div className="stat-label">Total Accounts</div>
            <div className="stat-value">{stats.total_users}</div>
          </div>
          <div className="stat-card">
            <div className="stat-label">Active Approved Profiles</div>
            <div className="stat-value">{stats.active_profiles}</div>
          </div>
          <div className="stat-card">
            <div className="stat-label">Pending Approvals</div>
            <div className="stat-value">{stats.pending_approvals}</div>
          </div>
          <div className="stat-card">
            <div className="stat-label">Open Safety Reports</div>
            <div className="stat-value">{stats.open_reports}</div>
          </div>
        </div>
      )}

      <div className="tab-bar" role="tablist" aria-label="Administration sections">
        <button
          type="button"
          className={`tab-btn ${activeTab === 'profiles' ? 'active' : ''}`}
          onClick={() => setActiveTab('profiles')}
        >
          Profiles ({profiles.length})
        </button>
        <button
          type="button"
          className={`tab-btn ${activeTab === 'reports' ? 'active' : ''}`}
          onClick={() => setActiveTab('reports')}
        >
          Safety Reports ({reports.length})
        </button>
        <button
          type="button"
          className={`tab-btn ${activeTab === 'users' ? 'active' : ''}`}
          onClick={() => setActiveTab('users')}
        >
          Users ({users.length})
        </button>
        <button
          type="button"
          className={`tab-btn ${activeTab === 'audit' ? 'active' : ''}`}
          onClick={() => setActiveTab('audit')}
        >
          Audit Logs ({auditLogs.length})
        </button>
      </div>

      <div className="card">
        <div className="table-scroll">
          {activeTab === 'profiles' && (
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Member</th>
                  <th>Location &amp; Career</th>
                  <th>Published</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {profiles.map((prof) => (
                  <tr key={prof.id}>
                    <td>
                      <strong>{prof.full_name}</strong>
                      <div className="form-hint">{prof.email}</div>
                    </td>
                    <td>
                      <div>{[prof.city, prof.state].filter(Boolean).join(', ') || '—'}</div>
                      <div className="form-hint">{prof.occupation || '—'}</div>
                    </td>
                    <td>{prof.is_published ? 'Yes' : 'Draft'}</td>
                    <td>
                      <span
                        className={`badge ${
                          prof.moderation_status === 'APPROVED'
                            ? 'badge-success'
                            : prof.moderation_status === 'REJECTED'
                              ? 'badge-danger'
                              : 'badge-warning'
                        }`}
                      >
                        {prof.moderation_status}
                      </span>
                    </td>
                    <td>
                      <div style={{ display: 'flex', gap: '0.4rem' }}>
                        <button
                          type="button"
                          className="btn btn-primary btn-sm"
                          disabled={busyId === prof.id}
                          onClick={() => handleModerateProfile(prof.id, 'APPROVED')}
                        >
                          Approve
                        </button>
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          disabled={busyId === prof.id}
                          onClick={() => handleModerateProfile(prof.id, 'REJECTED')}
                        >
                          Reject
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {activeTab === 'reports' && (
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Reported Member</th>
                  <th>Reason &amp; Details</th>
                  <th>Reporter</th>
                  <th>Status</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {reports.map((rep) => (
                  <tr key={rep.id}>
                    <td>
                      <strong>{rep.reported_name}</strong>
                      <div className="form-hint">Account: {rep.reported_user_status}</div>
                    </td>
                    <td style={{ maxWidth: 340 }}>
                      <strong>{rep.reason}</strong>
                      <div className="form-hint">{rep.details}</div>
                    </td>
                    <td>{rep.reporter_name}</td>
                    <td>
                      <span className="badge badge-neutral">{rep.status}</span>
                    </td>
                    <td>
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() => {
                          setSelectedReport(rep);
                          setResolutionNotes(rep.resolution_notes || '');
                        }}
                      >
                        Review
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {activeTab === 'users' && (
            <table className="admin-table">
              <thead>
                <tr>
                  <th>User</th>
                  <th>Role</th>
                  <th>Account Status</th>
                  <th>Joined</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {users.map((u) => (
                  <tr key={u.id}>
                    <td>
                      <strong>{u.full_name}</strong>
                      <div className="form-hint">{u.email} • {u.mobile_number}</div>
                    </td>
                    <td>
                      <span className={`badge ${u.role === 'ADMIN' ? 'badge-primary' : 'badge-neutral'}`}>
                        {u.role}
                      </span>
                    </td>
                    <td>
                      <span
                        className={`badge ${
                          u.account_status === 'ACTIVE'
                            ? 'badge-success'
                            : u.account_status === 'SUSPENDED'
                              ? 'badge-danger'
                              : 'badge-neutral'
                        }`}
                      >
                        {u.account_status}
                      </span>
                    </td>
                    <td>{formatRelativeDate(u.created_at)}</td>
                    <td>
                      {u.id !== currentUser?.id && (
                        u.account_status === 'ACTIVE' ? (
                          <button
                            type="button"
                            className="btn btn-danger btn-sm"
                            disabled={busyId === u.id}
                            onClick={() => handleUserStatus(u.id, 'suspend')}
                          >
                            Suspend
                          </button>
                        ) : (
                          <button
                            type="button"
                            className="btn btn-primary btn-sm"
                            disabled={busyId === u.id}
                            onClick={() => handleUserStatus(u.id, 'activate')}
                          >
                            Activate
                          </button>
                        )
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {activeTab === 'audit' && (
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Time</th>
                  <th>Actor</th>
                  <th>Action</th>
                  <th>Target</th>
                  <th>IP</th>
                </tr>
              </thead>
              <tbody>
                {auditLogs.map((log) => (
                  <tr key={log.id}>
                    <td>{formatRelativeDate(log.created_at)}</td>
                    <td>{log.actor_email || 'system'}</td>
                    <td><code>{log.action}</code></td>
                    <td>{log.target_type} {log.target_id ? `(${log.target_id.slice(0, 8)})` : ''}</td>
                    <td>{log.ip_address || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>

      <Modal
        isOpen={Boolean(selectedReport)}
        title="Review Safety Report"
        onClose={() => setSelectedReport(null)}
      >
        {selectedReport && (
          <form onSubmit={handleResolveReport}>
            <p style={{ marginBottom: '0.85rem', fontSize: '0.92rem' }}>
              <strong>Reported User:</strong> {selectedReport.reported_name} ({selectedReport.reason})
            </p>
            <div className="form-group">
              <label className="form-label" htmlFor="adm-rep-status">Resolution Status</label>
              <select
                id="adm-rep-status"
                className="form-select"
                value={reportStatus}
                onChange={(e) =>
                  setReportStatus(e.target.value as 'UNDER_REVIEW' | 'RESOLVED' | 'DISMISSED')
                }
              >
                <option value="UNDER_REVIEW">Under Review</option>
                <option value="RESOLVED">Resolved</option>
                <option value="DISMISSED">Dismissed</option>
              </select>
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="adm-rep-notes">Resolution Notes</label>
              <textarea
                id="adm-rep-notes"
                className="form-textarea"
                value={resolutionNotes}
                onChange={(e) => setResolutionNotes(e.target.value)}
              />
            </div>
            <label className="checkbox-row" htmlFor="adm-rep-suspend" style={{ marginBottom: '1rem' }}>
              <input
                id="adm-rep-suspend"
                type="checkbox"
                checked={suspendReported}
                onChange={(e) => setSuspendReported(e.target.checked)}
              />
              <span>Suspend reported user account immediately</span>
            </label>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.6rem' }}>
              <button type="button" className="btn btn-secondary" onClick={() => setSelectedReport(null)}>
                Cancel
              </button>
              <button type="submit" className="btn btn-primary" disabled={busyId === selectedReport.id}>
                Save Decision
              </button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
};
