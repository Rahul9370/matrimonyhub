import React from 'react';

export const LoadingSpinner: React.FC<{ label?: string }> = ({ label = 'Loading...' }) => (
  <div className="spinner-wrap" role="status" aria-live="polite">
    <div className="spinner-ring" aria-hidden="true" />
    <span>{label}</span>
  </div>
);
