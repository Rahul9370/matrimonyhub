import React, { useEffect, useState } from 'react';
import { Lock } from 'lucide-react';
import { apiClient, getAccessToken } from '../services/apiClient';
import { getInitials, normalizeApiMediaPath } from '../utils/formatters';

interface ProtectedImageProps {
  src: string | null | undefined;
  alt: string;
  fallbackName: string;
  className?: string;
  privacyHint?: string;
}

export const ProtectedImage: React.FC<ProtectedImageProps> = ({
  src,
  alt,
  fallbackName,
  className,
  privacyHint = 'Photo protected',
}) => {
  const [objectUrl, setObjectUrl] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
    if (!src) {
      setObjectUrl(null);
      return;
    }

    const token = getAccessToken();
    if (!token) {
      // Public preview mode (e.g. landing page featured cards); img onError handles restricted photos
      setObjectUrl(src);
      return;
    }

    let cancelled = false;
    let createdUrl: string | null = null;

    apiClient
      .get<Blob>(normalizeApiMediaPath(src), { responseType: 'blob' })
      .then((res) => {
        if (cancelled) return;
        createdUrl = URL.createObjectURL(res.data);
        setObjectUrl(createdUrl);
      })
      .catch(() => {
        if (!cancelled) {
          setObjectUrl(null);
          setFailed(true);
        }
      });

    return () => {
      cancelled = true;
      if (createdUrl) {
        URL.revokeObjectURL(createdUrl);
      }
    };
  }, [src]);

  if (!src || failed || !objectUrl) {
    return (
      <div className={`profile-avatar-fallback ${className || ''}`} aria-label={alt}>
        <span className="profile-avatar-initials">{getInitials(fallbackName)}</span>
        <span
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '0.25rem',
            fontSize: '0.72rem',
            opacity: 0.85,
          }}
        >
          <Lock size={12} aria-hidden="true" />
          {privacyHint}
        </span>
      </div>
    );
  }

  return (
    <img
      src={objectUrl}
      alt={alt}
      className={className}
      onError={() => setFailed(true)}
    />
  );
};
