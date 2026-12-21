import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bell, CheckCheck } from 'lucide-react';
import { EmptyState } from '../components/EmptyState';
import { LoadingSpinner } from '../components/LoadingSpinner';
import { useToast } from '../hooks/useToast';
import { extractApiErrorMessage } from '../services/apiClient';
import { notificationService } from '../services/notificationService';
import type { NotificationItem } from '../types/api';
import { formatRelativeDate } from '../utils/formatters';

export const NotificationsPage: React.FC = () => {
  const { showToast } = useToast();
  const navigate = useNavigate();
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await notificationService.getNotifications();
      setItems(data.results);
      setUnreadCount(data.unread_count);
    } catch (err) {
      showToast(extractApiErrorMessage(err, 'Unable to load notifications.'), 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    load();
  }, [load]);

  const handleMarkAllRead = async () => {
    try {
      await notificationService.markAllRead();
      setItems((prev) => prev.map((n) => ({ ...n, is_read: true })));
      setUnreadCount(0);
      showToast('All notifications marked as read.', 'success');
    } catch (err) {
      showToast(extractApiErrorMessage(err), 'error');
    }
  };

  const handleClick = async (item: NotificationItem) => {
    if (!item.is_read) {
      try {
        await notificationService.markRead(item.id);
        setItems((prev) => prev.map((n) => (n.id === item.id ? { ...n, is_read: true } : n)));
        setUnreadCount((c) => Math.max(0, c - 1));
      } catch {
        // Ignore
      }
    }
    if (item.target_url) {
      navigate(item.target_url);
    }
  };

  return (
    <div className="container page-section">
      <div className="page-header">
        <div>
          <h1>Notifications</h1>
          <p className="page-subtitle">
            {unreadCount > 0 ? `${unreadCount} unread updates` : 'You are all caught up.'}
          </p>
        </div>
        {unreadCount > 0 && (
          <button type="button" className="btn btn-secondary" onClick={handleMarkAllRead}>
            <CheckCheck size={16} /> Mark All Read
          </button>
        )}
      </div>

      {loading ? (
        <LoadingSpinner label="Loading notifications..." />
      ) : items.length === 0 ? (
        <EmptyState
          icon={<Bell size={24} />}
          title="No notifications yet"
          description="You will receive updates here when members send interests, accept connections, or message you."
        />
      ) : (
        <div className="card">
          {items.map((item) => (
            <button
              key={item.id}
              type="button"
              className={`notif-item ${item.is_read ? '' : 'unread'}`}
              onClick={() => handleClick(item)}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', width: '100%', gap: '1rem' }}>
                <strong style={{ fontSize: '0.96rem' }}>{item.title}</strong>
                <span className="form-hint">{formatRelativeDate(item.created_at)}</span>
              </div>
              <span style={{ color: 'var(--color-text-secondary)', fontSize: '0.9rem' }}>{item.body}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
};
