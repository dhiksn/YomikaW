import { Search, X } from 'lucide-react';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { fetchSearch } from '../api/client';
import type { MangaItem, PaginationInfo } from '../api/types';
import { EmptyState } from '../components/EmptyState';
import { ErrorState } from '../components/ErrorState';
import { InfiniteScrollSentinel } from '../components/InfiniteScrollSentinel';
import { MangaCard } from '../components/MangaCard';
import { MangaGridSkeleton } from '../components/Skeleton';
import { useApp } from '../context/AppContext';

export function SearchPage() {
  const { activeSourceId, activeSource, setSourcePickerOpen } = useApp();
  const [searchParams, setSearchParams] = useSearchParams();

  const urlQuery = searchParams.get('q') || '';
  const [inputVal, setInputVal] = useState(urlQuery);

  const [items, setItems] = useState<MangaItem[]>([]);
  const [pagination, setPagination] = useState<PaginationInfo | undefined>(undefined);
  const [emptyMessage, setEmptyMessage] = useState<string | undefined>(undefined);
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<unknown>(null);

  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    setInputVal(urlQuery);
  }, [urlQuery]);

  const runSearch = useCallback(
    async (query: string, pageNum: number, append: boolean) => {
      const trimmed = query.trim();
      if (!trimmed) {
        setItems([]);
        setPagination(undefined);
        setEmptyMessage(undefined);
        setError(null);
        setLoading(false);
        return;
      }

      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;

      if (append) {
        setLoadingMore(true);
      } else {
        setLoading(true);
        setError(null);
        setEmptyMessage(undefined);
      }

      try {
        const res = await fetchSearch(activeSourceId, trimmed, pageNum, controller.signal);
        if (res.emptyMessage) {
          setItems([]);
          setPagination(undefined);
          setEmptyMessage(res.emptyMessage);
        } else {
          setItems((prev) => {
            if (!append) return res.items;
            const seen = new Set(prev.map((m) => m.slug));
            return [...prev, ...res.items.filter((m) => !seen.has(m.slug))];
          });
          setPagination(res.pagination);
        }
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        setError(err);
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
          setLoadingMore(false);
        }
      }
    },
    [activeSourceId],
  );

  useEffect(() => {
    runSearch(urlQuery, 1, false);
    return () => abortRef.current?.abort();
  }, [urlQuery, runSearch]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = inputVal.trim();
    if (q) {
      setSearchParams({ q });
    } else {
      setSearchParams({});
    }
  };

  return (
    <div className="container" style={{ paddingBlock: 'var(--space-6)' }}>
      <h1
        className="font-display"
        style={{
          fontSize: 'clamp(1.35rem, 2.5vw, 1.85rem)',
          fontWeight: 800,
          marginBottom: 'var(--space-2)',
        }}
      >
        Cari di {activeSource?.name || activeSourceId}
      </h1>
      <p
        style={{
          fontSize: 'var(--text-sm)',
          color: 'var(--text-secondary)',
          marginBottom: 'var(--space-5)',
        }}
      >
        Temukan manga, manhwa, atau manhua berdasarkan judul.
      </p>

      <form
        onSubmit={handleSubmit}
        role="search"
        style={{
          display: 'flex',
          gap: 'var(--space-2)',
          marginBottom: 'var(--space-6)',
          maxWidth: 640,
        }}
      >
        <div
          style={{
            flex: 1,
            display: 'flex',
            alignItems: 'center',
            gap: 'var(--space-2)',
            background: 'var(--bg-surface)',
            border: '1px solid var(--border-default)',
            borderRadius: 'var(--radius-md)',
            padding: '0 var(--space-3)',
            minHeight: 46,
          }}
        >
          <Search size={18} color="var(--text-muted)" aria-hidden="true" />
          <input
            type="search"
            value={inputVal}
            onChange={(e) => setInputVal(e.target.value)}
            placeholder="Ketik judul manga (contoh: Solo Leveling, One Piece)..."
            aria-label="Kata kunci pencarian manga"
            style={{
              flex: 1,
              background: 'transparent',
              border: 'none',
              outline: 'none',
              fontSize: 'var(--text-sm)',
              minWidth: 0,
            }}
          />
          {inputVal && (
            <button
              type="button"
              onClick={() => {
                setInputVal('');
                setSearchParams({});
              }}
              aria-label="Hapus kata kunci"
              style={{ color: 'var(--text-muted)', display: 'flex', padding: 4 }}
            >
              <X size={16} aria-hidden="true" />
            </button>
          )}
        </div>
        <button
          type="submit"
          style={{
            minHeight: 46,
            padding: '0 var(--space-5)',
            borderRadius: 'var(--radius-md)',
            background: 'var(--accent-primary)',
            color: 'var(--text-on-accent)',
            fontSize: 'var(--text-sm)',
            fontWeight: 600,
            flexShrink: 0,
          }}
        >
          Cari
        </button>
      </form>

      {!urlQuery.trim() ? (
        <EmptyState
          title="Mulai Pencarian"
          description={`Masukkan judul yang ingin dicari di ${activeSource?.name || activeSourceId}, atau ganti sumber bila judul tidak ditemukan.`}
          icon={<Search size={26} aria-hidden="true" />}
        />
      ) : loading ? (
        <MangaGridSkeleton count={12} />
      ) : error ? (
        <ErrorState error={error} onRetry={() => runSearch(urlQuery, 1, false)} />
      ) : emptyMessage || items.length === 0 ? (
        <EmptyState
          title="Tidak Ada Hasil"
          description={
            emptyMessage ||
            `Kami tidak menemukan judul "${urlQuery}" di ${activeSource?.name || activeSourceId}. Coba kata kunci lain atau cari di sumber berbeda.`
          }
          action={
            <button
              type="button"
              onClick={() => setSourcePickerOpen(true)}
              style={{
                minHeight: 44,
                padding: '0 var(--space-5)',
                borderRadius: 'var(--radius-md)',
                background: 'var(--bg-surface-elevated)',
                border: '1px solid var(--border-default)',
                fontSize: 'var(--text-sm)',
                fontWeight: 600,
              }}
            >
              Coba Sumber Lain
            </button>
          }
        />
      ) : (
        <>
          <p
            style={{
              fontSize: 'var(--text-xs)',
              color: 'var(--text-muted)',
              marginBottom: 'var(--space-4)',
            }}
          >
            Menampilkan hasil untuk <strong style={{ color: 'var(--text-primary)' }}>&ldquo;{urlQuery}&rdquo;</strong>
          </p>

          <div className="manga-grid animate-enter">
            {items.map((item, idx) => (
              <MangaCard key={`${item.slug}-${idx}`} manga={item} sourceId={activeSourceId} />
            ))}
          </div>

          <InfiniteScrollSentinel
            pagination={pagination}
            loadingMore={loadingMore}
            onLoadMore={(nextPage) => runSearch(urlQuery, nextPage, true)}
          />
        </>
      )}
    </div>
  );
}
