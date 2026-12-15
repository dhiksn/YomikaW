import React, { useEffect, useState } from 'react';

interface SmartImageProps {
  primarySrc: string;
  fallbackSrc?: string;
  alt: string;
  className?: string;
  loading?: 'lazy' | 'eager';
  loadingLabel?: string;
  referrerPolicy?: React.HTMLAttributeReferrerPolicy;
  fetchPriority?: 'high' | 'low' | 'auto';
  onFinalError?: () => void;
}

export function SmartImage({
  primarySrc,
  fallbackSrc,
  alt,
  className = '',
  loading = 'lazy',
  loadingLabel,
  referrerPolicy,
  fetchPriority,
  onFinalError,
}: SmartImageProps) {
  const [stage, setStage] = useState<'primary' | 'fallback' | 'placeholder'>(
    primarySrc ? 'primary' : fallbackSrc ? 'fallback' : 'placeholder',
  );
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    setStage(primarySrc ? 'primary' : fallbackSrc ? 'fallback' : 'placeholder');
    setLoaded(false);
  }, [primarySrc, fallbackSrc]);

  if (stage === 'placeholder') {
    return (
      <div
        className={`smart-img-placeholder ${className}`}
        role="img"
        aria-label={alt}
        style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          gap: '8px',
          width: '100%',
          height: '100%',
          background: 'var(--bg-surface-elevated)',
          color: 'var(--text-muted)',
          padding: '16px',
          textAlign: 'center',
        }}
      >
        <svg
          width="32"
          height="32"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <rect x="3" y="3" width="18" height="18" rx="2" />
          <circle cx="9" cy="9" r="2" />
          <path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21" />
        </svg>
        <span style={{ fontSize: 'var(--text-xs)' }}>Gambar tidak tersedia</span>
      </div>
    );
  }

  const currentSrc = stage === 'primary' ? primarySrc : fallbackSrc || '';

  return (
    <>
      {!loaded && (
        <div
          className="skeleton-box"
          aria-hidden="true"
          style={{
            position: 'absolute',
            inset: 0,
            borderRadius: 0,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '8px',
            color: 'var(--text-muted)',
            fontSize: 'var(--text-xs)',
          }}
        >
          {loadingLabel && (
            <>
              <span className="spinner" style={{ width: 20, height: 20, borderWidth: 2 }} />
              <span className="font-mono">{loadingLabel}</span>
            </>
          )}
        </div>
      )}
      <img
        src={currentSrc}
        alt={alt}
        loading={loading}
        decoding="async"
        referrerPolicy={stage === 'primary' ? referrerPolicy : undefined}
        fetchPriority={fetchPriority}
        className={className}
        onLoad={() => setLoaded(true)}
        onError={() => {
          if (stage === 'primary' && fallbackSrc) {
            setLoaded(false);
            setStage('fallback');
          } else {
            setStage('placeholder');
            onFinalError?.();
          }
        }}
      />
    </>
  );
}
