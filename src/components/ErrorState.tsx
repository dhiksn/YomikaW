import {
  AlertTriangle,
  Clock,
  Lock,
  RefreshCw,
  SearchX,
  ShieldAlert,
  WifiOff,
} from 'lucide-react';
import React from 'react';
import { ApiRequestError } from '../api/client';

interface ErrorStateProps {
  error: unknown;
  onRetry?: () => void;
  action?: React.ReactNode;
}

function classifyError(error: unknown): {
  badge: string;
  title: string;
  message: string;
  hint: string;
  icon: React.ReactNode;
} {
  const err =
    error instanceof ApiRequestError
      ? error
      : new ApiRequestError(
          error instanceof Error ? error.message : 'Terjadi kesalahan yang tidak diketahui.',
          'UNKNOWN_ERROR',
          500,
        );

  const lowerMsg = err.message.toLowerCase();
  const isLoginRequired =
    lowerMsg.includes('login') ||
    lowerMsg.includes('masuk') ||
    lowerMsg.includes('autentikasi') ||
    lowerMsg.includes('akun');

  if (isLoginRequired) {
    return {
      badge: 'AUTH_REQUIRED',
      title: 'Sumber Memerlukan Login',
      message: err.message,
      hint: 'Konten dari sumber atau kategori ini memerlukan kredensial login di sisi server API.',
      icon: <Lock size={26} aria-hidden="true" />,
    };
  }

  if (err.code === 'NOT_FOUND' || err.status === 404) {
    return {
      badge: 'NOT_FOUND',
      title: 'Konten Tidak Ditemukan',
      message: err.message,
      hint: 'Endpoint, manga, atau chapter ini mungkin tidak tersedia di sumber yang dipilih.',
      icon: <SearchX size={26} aria-hidden="true" />,
    };
  }

  if (err.code === 'UPSTREAM_TIMEOUT') {
    return {
      badge: 'UPSTREAM_TIMEOUT',
      title: 'Koneksi Sumber Timeout',
      message: err.message,
      hint: 'Server sumber terlalu lama merespons. Silakan coba muat ulang beberapa saat lagi.',
      icon: <Clock size={26} aria-hidden="true" />,
    };
  }

  if (err.code === 'TOO_MANY_REQUESTS' || err.status === 429) {
    return {
      badge: 'TOO_MANY_REQUESTS',
      title: 'Batas Permintaan Tercapai',
      message: err.message,
      hint: 'Tunggu beberapa detik sebelum mencoba lagi.',
      icon: <AlertTriangle size={26} aria-hidden="true" />,
    };
  }

  if (err.code.startsWith('CF_')) {
    return {
      badge: err.code,
      title: 'Proteksi Cloudflare Gagal Dilewati',
      message: err.message,
      hint: 'Sumber sedang dilindungi Cloudflare. Coba lagi sebentar atau pilih sumber lain.',
      icon: <ShieldAlert size={26} aria-hidden="true" />,
    };
  }

  if (err.code === 'NETWORK_ERROR') {
    return {
      badge: 'NETWORK_ERROR',
      title: 'Koneksi Terputus',
      message: err.message,
      hint: 'Pastikan koneksi internet aktif dan API dapat diakses.',
      icon: <WifiOff size={26} aria-hidden="true" />,
    };
  }

  return {
    badge: err.code || 'UPSTREAM_ERROR',
    title: 'Gagal Memuat dari Sumber',
    message: err.message,
    hint: 'Server sumber sedang mengalami gangguan atau perubahan struktur.',
    icon: <AlertTriangle size={26} aria-hidden="true" />,
  };
}

export function ErrorState({ error, onRetry, action }: ErrorStateProps) {
  const info = classifyError(error);

  return (
    <div
      role="alert"
      className="animate-enter"
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        textAlign: 'center',
        padding: 'var(--space-10) var(--space-5)',
        background: 'var(--bg-surface)',
        border: '1px solid var(--border-default)',
        borderRadius: 'var(--radius-lg)',
        marginBlock: 'var(--space-6)',
      }}
    >
      <div
        style={{
          width: 56,
          height: 56,
          borderRadius: 'var(--radius-full)',
          background: 'var(--status-danger-soft)',
          color: 'var(--status-danger)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          marginBottom: 'var(--space-4)',
        }}
      >
        {info.icon}
      </div>

      <span
        className="font-mono"
        style={{
          fontSize: 'var(--text-xs)',
          color: 'var(--status-danger)',
          background: 'var(--status-danger-soft)',
          padding: '2px 10px',
          borderRadius: 'var(--radius-full)',
          marginBottom: 'var(--space-3)',
          letterSpacing: '0.04em',
        }}
      >
        {info.badge}
      </span>

      <h2
        className="font-display"
        style={{
          fontSize: 'var(--text-xl)',
          fontWeight: 700,
          color: 'var(--text-primary)',
          marginBottom: 'var(--space-2)',
        }}
      >
        {info.title}
      </h2>

      <p
        style={{
          fontSize: 'var(--text-sm)',
          color: 'var(--text-primary)',
          maxWidth: '48ch',
          marginBottom: 'var(--space-2)',
        }}
      >
        {info.message}
      </p>

      <p
        style={{
          fontSize: 'var(--text-xs)',
          color: 'var(--text-muted)',
          maxWidth: '48ch',
          marginBottom: 'var(--space-5)',
        }}
      >
        {info.hint}
      </p>

      <div style={{ display: 'flex', gap: 'var(--space-3)', flexWrap: 'wrap', justifyContent: 'center' }}>
        {onRetry && (
          <button
            type="button"
            onClick={onRetry}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 'var(--space-2)',
              minHeight: 44,
              padding: '0 var(--space-5)',
              borderRadius: 'var(--radius-md)',
              background: 'var(--accent-primary)',
              color: 'var(--text-on-accent)',
              fontWeight: 600,
              fontSize: 'var(--text-sm)',
            }}
          >
            <RefreshCw size={16} aria-hidden="true" />
            Coba Lagi
          </button>
        )}
        {action}
      </div>
    </div>
  );
}
