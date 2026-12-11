import { SlidersHorizontal, X } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { fetchGenres, fetchListFilter, fetchTypes } from '../api/client';
import type { GenreItem, MangaItem, PaginationInfo, TypeItem } from '../api/types';
import { EmptyState } from '../components/EmptyState';
import { ErrorState } from '../components/ErrorState';
import { InfiniteScrollSentinel } from '../components/InfiniteScrollSentinel';
import { MangaCard } from '../components/MangaCard';
import { MangaGridSkeleton } from '../components/Skeleton';
import { useApp } from '../context/AppContext';

export function ExplorePage() {
  const { activeSourceId, activeSource, softkomikCategory } = useApp();
  const [searchParams, setSearchParams] = useSearchParams();

  const genreParam = searchParams.get('genre') || '';
  const typeParam = searchParams.get('type') || '';
  const statusParam = searchParams.get('status') || '';
  const sortParam = searchParams.get('sort') || activeSource?.sorts[0]?.id || 'latest';

  const [genres, setGenres] = useState<GenreItem[]>([]);
  const [types, setTypes] = useState<TypeItem[]>([]);
  const [items, setItems] = useState<MangaItem[]>([]);
  const [pagination, setPagination] = useState<PaginationInfo | undefined>(undefined);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<unknown>(null);

  const abortRef = useRef<AbortController | null>(null);

  // Load genres and types for active source
  useEffect(() => {
    const controller = new AbortController();
    setGenres([]);
    setTypes([]);

    fetchGenres(activeSourceId, controller.signal)
      .then(setGenres)
      .catch(() => {
        // Some sources don't expose /genres; handle gracefully
      });

    fetchTypes(activeSourceId, controller.signal)
      .then(setTypes)
      .catch(() => {
        // Some sources don't expose /types; handle gracefully
      });

    return () => controller.abort();
  }, [activeSourceId]);

  const loadList = useCallback(
    async (pageNum: number, append: boolean) => {
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;

      if (append) {
        setLoadingMore(true);
      } else {
        setLoading(true);
        setError(null);
      }

      try {
        const res = await fetchListFilter(
          activeSourceId,
          {
            page: pageNum,
            sort: sortParam,
            status: statusParam || undefined,
            type: typeParam || undefined,
            genre: genreParam || undefined,
            category: softkomikCategory,
          },
          controller.signal,
        );
        setItems((prev) => {
          if (!append) return res.items;
          const seen = new Set(prev.map((m) => m.slug));
          return [...prev, ...res.items.filter((m) => !seen.has(m.slug))];
        });
        setPagination(res.pagination);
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
    [activeSourceId, sortParam, statusParam, typeParam, genreParam, softkomikCategory],
  );

  useEffect(() => {
    loadList(1, false);
    return () => abortRef.current?.abort();
  }, [loadList]);

  const updateFilter = (key: string, value: string) => {
    const next = new URLSearchParams(searchParams);
    if (value) {
      next.set(key, value);
    } else {
      next.delete(key);
    }
    setSearchParams(next, { replace: true });
  };

  const clearFilters = () => {
    setSearchParams({}, { replace: true });
  };

  const hasFilters = Boolean(genreParam || typeParam || statusParam);
  const availableSorts = activeSource?.sorts ?? [];

  return (
    <div className="container" style={{ paddingBlock: 'var(--space-6)' }}>
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 'var(--space-3)',
          marginBottom: 'var(--space-5)',
        }}
      >
        <div>
          <h1
            className="font-display"
            style={{
              fontSize: 'clamp(1.35rem, 2.5vw, 1.85rem)',
              fontWeight: 800,
              display: 'flex',
              alignItems: 'center',
              gap: 'var(--space-2)',
            }}
          >
            <SlidersHorizontal size={22} color="var(--accent-primary)" aria-hidden="true" />
            Jelajah {activeSource?.name || activeSourceId}
          </h1>
          <p style={{ fontSize: 'var(--text-xs)', color: 'var(--text-muted)' }}>
            Saring katalog berdasarkan genre, tipe, status, dan urutan
          </p>
        </div>

        {hasFilters && (
          <button
            type="button"
            onClick={clearFilters}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 'var(--space-1)',
              minHeight: 40,
              padding: '0 var(--space-3)',
              borderRadius: 'var(--radius-full)',
              background: 'var(--bg-surface)',
              border: '1px solid var(--border-default)',
              fontSize: 'var(--text-xs)',
              fontWeight: 600,
              color: 'var(--text-secondary)',
            }}
          >
            <X size={14} aria-hidden="true" />
            Reset Filter
          </button>
        )}
      </div>

      {/* Filter Controls */}
      <section
        aria-label="Filter katalog"
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))',
          gap: 'var(--space-3)',
          padding: 'var(--space-4)',
          background: 'var(--bg-surface)',
          border: '1px solid var(--border-subtle)',
          borderRadius: 'var(--radius-lg)',
          marginBottom: 'var(--space-6)',
        }}
      >
        {/* Genre */}
        <label style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-1)' }}>
          <span style={{ fontSize: 'var(--text-xs)', fontWeight: 600, color: 'var(--text-secondary)' }}>
            Genre
          </span>
          <select
            value={genreParam}
            onChange={(e) => updateFilter('genre', e.target.value)}
            style={{
              minHeight: 42,
              padding: '0 var(--space-3)',
              borderRadius: 'var(--radius-sm)',
              background: 'var(--bg-canvas)',
              border: '1px solid var(--border-default)',
              fontSize: 'var(--text-sm)',
            }}
          >
            <option value="">Semua Genre</option>
            {genres.map((g) => (
              <option key={g.slug} value={g.slug}>
                {g.name}
              </option>
            ))}
          </select>
        </label>

        {/* Type */}
        <label style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-1)' }}>
          <span style={{ fontSize: 'var(--text-xs)', fontWeight: 600, color: 'var(--text-secondary)' }}>
            Tipe
          </span>
          <select
            value={typeParam}
            onChange={(e) => updateFilter('type', e.target.value)}
            style={{
              minHeight: 42,
              padding: '0 var(--space-3)',
              borderRadius: 'var(--radius-sm)',
              background: 'var(--bg-canvas)',
              border: '1px solid var(--border-default)',
              fontSize: 'var(--text-sm)',
            }}
          >
            <option value="">Semua Tipe</option>
            {(types.length > 0
              ? types
              : [
                  { name: 'Manga', slug: 'manga' },
                  { name: 'Manhwa', slug: 'manhwa' },
                  { name: 'Manhua', slug: 'manhua' },
                ]
            ).map((t) => (
              <option key={t.slug} value={t.slug}>
                {t.name}
              </option>
            ))}
          </select>
        </label>

        {/* Status */}
        <label style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-1)' }}>
          <span style={{ fontSize: 'var(--text-xs)', fontWeight: 600, color: 'var(--text-secondary)' }}>
            Status
          </span>
          <select
            value={statusParam}
            onChange={(e) => updateFilter('status', e.target.value)}
            style={{
              minHeight: 42,
              padding: '0 var(--space-3)',
              borderRadius: 'var(--radius-sm)',
              background: 'var(--bg-canvas)',
              border: '1px solid var(--border-default)',
              fontSize: 'var(--text-sm)',
            }}
          >
            <option value="">Semua Status</option>
            <option value="ongoing">Ongoing</option>
            <option value="completed">Completed</option>
          </select>
        </label>

        {/* Sort */}
        {availableSorts.length > 0 && (
          <label style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-1)' }}>
            <span style={{ fontSize: 'var(--text-xs)', fontWeight: 600, color: 'var(--text-secondary)' }}>
              Urutkan
            </span>
            <select
              value={sortParam}
              onChange={(e) => updateFilter('sort', e.target.value)}
              style={{
                minHeight: 42,
                padding: '0 var(--space-3)',
                borderRadius: 'var(--radius-sm)',
                background: 'var(--bg-canvas)',
                border: '1px solid var(--border-default)',
                fontSize: 'var(--text-sm)',
              }}
            >
              {availableSorts.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </label>
        )}
      </section>

      {/* Results */}
      {loading ? (
        <MangaGridSkeleton count={12} />
      ) : error ? (
        <ErrorState error={error} onRetry={() => loadList(1, false)} />
      ) : items.length === 0 ? (
        <EmptyState
          title="Tidak ada manga yang cocok"
          description="Coba ubah kombinasi genre, tipe, atau status untuk melihat judul lainnya."
          action={
            hasFilters ? (
              <button
                type="button"
                onClick={clearFilters}
                style={{
                  minHeight: 44,
                  padding: '0 var(--space-5)',
                  borderRadius: 'var(--radius-md)',
                  background: 'var(--accent-primary)',
                  color: 'var(--text-on-accent)',
                  fontWeight: 600,
                  fontSize: 'var(--text-sm)',
                }}
              >
                Reset Semua Filter
              </button>
            ) : undefined
          }
        />
      ) : (
        <>
          <div className="manga-grid animate-enter">
            {items.map((item, idx) => (
              <MangaCard key={`${item.slug}-${idx}`} manga={item} sourceId={activeSourceId} />
            ))}
          </div>

          <InfiniteScrollSentinel
            pagination={pagination}
            loadingMore={loadingMore}
            onLoadMore={(nextPage) => loadList(nextPage, true)}
          />
        </>
      )}
    </div>
  );
}
