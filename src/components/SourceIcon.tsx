import { useEffect, useState } from 'react';

interface SourceIconProps {
  name: string;
  icon?: string;
  size?: number;
}

export function SourceIcon({ name, icon, size = 24 }: SourceIconProps) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [icon]);

  const initial = (name || '?').trim().charAt(0).toUpperCase();

  if (!icon || failed) {
    return (
      <span
        aria-hidden="true"
        style={{
          width: size,
          height: size,
          borderRadius: '6px',
          background: 'var(--accent-primary-soft)',
          color: 'var(--accent-primary)',
          border: '1px solid var(--accent-primary-border)',
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          fontFamily: 'var(--font-mono)',
          fontWeight: 700,
          fontSize: Math.max(10, Math.round(size * 0.48)),
          flexShrink: 0,
        }}
      >
        {initial}
      </span>
    );
  }

  return (
    <img
      src={icon}
      alt=""
      width={size}
      height={size}
      loading="lazy"
      onError={() => setFailed(true)}
      style={{
        width: size,
        height: size,
        borderRadius: '6px',
        objectFit: 'cover',
        background: 'var(--bg-surface-elevated)',
        flexShrink: 0,
      }}
    />
  );
}
