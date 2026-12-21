import React from 'react';

interface EmptyStateProps {
  icon?: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
}

export const EmptyState: React.FC<EmptyStateProps> = ({ icon, title, description, action }) => (
  <div className="empty-state">
    {icon && (
      <div className="empty-state-icon" aria-hidden="true">
        {icon}
      </div>
    )}
    <h3>{title}</h3>
    <p style={{ color: 'var(--color-text-secondary)', maxWidth: 460, margin: '0 auto 1.25rem' }}>{description}</p>
    {action}
  </div>
);
