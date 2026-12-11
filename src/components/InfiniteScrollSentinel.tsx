import { useEffect, useRef } from 'react';
import type { PaginationInfo } from '../api/types';

interface InfiniteScrollSentinelProps {
  pagination?: PaginationInfo;
  loadingMore: boolean;
  onLoadMore: (nextPage: number) => void;
}

export function InfiniteScrollSentinel({
  pagination,
  loadingMore,
  onLoadMore,
}: InfiniteScrollSentinelProps) {
  const sentinelRef = useRef<HTMLDivElement>(null);
  const triggeredPageRef = useRef<number | null>(null);

  const nextPage = pagination?.nextPage ?? null;

  // Reset triggered tracker when pagination advances or resets
  useEffect(() => {
    if (!loadingMore) {
      triggeredPageRef.current = null;
    }
  }, [pagination?.page, loadingMore]);

  useEffect(() => {
    const el = sentinelRef.current;
    if (!el || nextPage === null) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (
          entry?.isIntersecting &&
          !loadingMore &&
          nextPage !== null &&
          triggeredPageRef.current !== nextPage
        ) {
          triggeredPageRef.current = nextPage;
          onLoadMore(nextPage);
        }
      },
      { rootMargin: '420px 0px' },
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, [nextPage, loadingMore, onLoadMore]);

  if (!pagination) return null;

  if (nextPage === null) {
    return (
      <div
        style={{
          textAlign: 'center',
          marginTop: 'var(--space-10)',
          fontSize: 'var(--text-xs)',
          color: 'var(--text-muted)',
        }}
      >
        Semua halaman telah ditampilkan (Halaman {pagination.page}
        {pagination.maxPage ? ` dari ${pagination.maxPage}` : ''})
      </div>
    );
  }

  return (
    <div
      ref={sentinelRef}
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 'var(--space-2)',
        marginTop: 'var(--space-8)',
        minHeight: 64,
      }}
    >
      {loadingMore ? (
        <div
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 'var(--space-3)',
            color: 'var(--text-secondary)',
            fontSize: 'var(--text-sm)',
          }}
        >
          <span className="spinner" aria-hidden="true" />
          <span>Memuat halaman {nextPage}...</span>
        </div>
      ) : (
        <span className="font-mono" style={{ fontSize: 'var(--text-xs)', color: 'var(--text-muted)' }}>
          Halaman {pagination.page}
          {pagination.maxPage ? ` dari ${pagination.maxPage}` : ''} · Gulir untuk halaman berikutnya
        </span>
      )}
    </div>
  );
}
