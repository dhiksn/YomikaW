import { AlertTriangle, BookOpen, ChevronRight, Layers, ShieldCheck } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { fetchListing, fetchMangaDetail, getCoverImageCandidates } from '../api/client';
import type { MangaItem, PaginationInfo, ReadingHistoryEntry, SoftkomikCategory, SortOption } from '../api/types';
import { EmptyState } from '../components/EmptyState';
import { ErrorState } from '../components/ErrorState';
import { InfiniteScrollSentinel } from '../components/InfiniteScrollSentinel';
import { MangaCard } from '../components/MangaCard';
import { MangaGridSkeleton } from '../components/Skeleton';
import { SmartImage } from '../components/SmartImage';
import { SortTabs } from '../components/SortTabs';
import { SourceIcon } from '../components/SourceIcon';
import { useApp } from '../context/AppContext';

const SOFTKOMIK_CATEGORIES: Array<{ id: SoftkomikCategory; label: string }> = [
  { id: 'normal', label: 'Normal' },
  { id: 'sensitive', label: 'Sensitif' },
  { id: 'nsfw', label: 'NSFW (18+)' },
  { id: 'all', label: 'Semua' },
];

const EMPTY_SORTS: SortOption[] = [];
const CONTINUE_READING_COUNT = 6;

function ContinueReadingCard({ entry }: { entry: ReadingHistoryEntry }) {
  const { primary, fallback } = getCoverImageCandidates(entry.cover);
  const readUrl = `/read/${encodeURIComponent(entry.source)}/${encodeURIComponent(entry.slug)}/${encodeURIComponent(entry.chapter)}`;
  const detailUrl = `/manga/${encodeURIComponent(entry.source)}/${encodeURIComponent(entry.slug)}`;

  return (
    <div className="cr-card">
      <Link to={detailUrl} className="cr-cover-wrap" tabIndex={-1} aria-hidden="true">
        <SmartImage
          primarySrc={primary}
          fallbackSrc={fallback}
          alt={`Sampul ${entry.title}`}
          className="cr-cover-img"
          loading="eager"
          referrerPolicy="no-referrer"
        />
        <div className="cr-gradient" aria-hidden="true" />
      </Link>
      <div className="cr-body">
        <Link to={detailUrl} className="cr-title">{entry.title}</Link>
        <p className="cr-chapter">
          {entry.chapterTitle}
          {entry.readMode && entry.readMode !== 'vertical' && typeof entry.pageIdx === 'number'
            ? ` · Hal. ${entry.pageIdx + 1}`
            : typeof entry.scrollRatio === 'number' && entry.scrollRatio > 0.02
              ? ` · ${Math.round(entry.scrollRatio * 100)}%`
              : ''}
        </p>
        <Link to={readUrl} className="cr-continue-btn">
          <BookOpen size={13} aria-hidden="true" />
          Lanjutkan
        </Link>
      </div>
    </div>
  );
}

export function HomePage() {
  const {
    activeSourceId,
    activeSource,
    sourcesLoading,
    sourcesError,
    reloadSources,
    softkomikCategory,
    setSoftkomikCategory,
    nsfwConfirmed,
    confirmNsfw,
    setSourcePickerOpen,
    history,
    updateHistoryCover,
  } = useApp();

  const continueReading = history.slice(0, CONTINUE_READING_COUNT);
  const backfilledRef = useRef<Set<string>>(new Set());

  const availableSorts = useMemo(() => activeSource?.sorts ?? EMPTY_SORTS, [activeSource]);
  const [activeSort, setActiveSort] = useState<string>('latest');
  const [items, setItems] = useState<MangaItem[]>([]);
  const [pagination, setPagination] = useState<PaginationInfo | undefined>(undefined);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const [pendingNsfwCat, setPendingNsfwCat] = useState<SoftkomikCategory | null>(null);

  const abortRef = useRef<AbortController | null>(null);

  // Backfill cover images for older history entries that were saved without cover
  useEffect(() => {
    const missing = continueReading.filter((h) => !h.cover);
    if (!missing.length) return;

    const controller = new AbortController();
    missing.forEach((entry) => {
      const fromListing =
        entry.source === activeSourceId
          ? items.find((m) => m.slug === entry.slug && m.cover)?.cover
          : undefined;
      if (fromListing) {
        updateHistoryCover(entry.source, entry.slug, fromListing);
        return;
      }

      const key = `${entry.source}::${entry.slug}`;
      if (backfilledRef.current.has(key)) return;
      backfilledRef.current.add(key);

      fetchMangaDetail(entry.source, entry.slug, controller.signal)
        .then((detail) => {
          if (detail.cover) updateHistoryCover(entry.source, entry.slug, detail.cover);
        })
        .catch(() => {});
    });

    return () => controller.abort();
  }, [continueReading, activeSourceId, items, updateHistoryCover]);

  // Sync activeSort to a supported sort whenever activeSource changes
  useEffect(() => {
    if (!availableSorts.length) return;
    if (!availableSorts.some((s) => s.id === activeSort)) {
      setActiveSort(availableSorts[0].id);
    }
  }, [availableSorts, activeSort]);

  const loadPage = useCallback(
    async (pageNum: number, append: boolean) => {
      if (!activeSourceId || !activeSort) return;
      if (availableSorts.length > 0 && !availableSorts.some((s) => s.id === activeSort)) {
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
      }

      try {
        const res = await fetchListing(
          activeSourceId,
          activeSort,
          { page: pageNum, category: softkomikCategory },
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
    [activeSourceId, activeSort, softkomikCategory, availableSorts],
  );

  useEffect(() => {
    if (sourcesLoading || sourcesError) return;
    loadPage(1, false);
    return () => abortRef.current?.abort();
  }, [sourcesLoading, sourcesError, loadPage]);

  const handleSelectCategory = (cat: SoftkomikCategory) => {
    if ((cat === 'nsfw' || cat === 'all' || cat === 'sensitive') && !nsfwConfirmed) {
      setPendingNsfwCat(cat);
      return;
    }
    setSoftkomikCategory(cat);
  };

  if (sourcesError) {
    return (
      <div className="container" style={{ paddingBlock: 'var(--space-6)' }}>
        <ErrorState error={sourcesError} onRetry={reloadSources} />
      </div>
    );
  }

  return (
    <div className="container" style={{ paddingBlock: 'var(--space-6)' }}>
      {/* Editorial Header */}
      <section
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 'var(--space-4)',
          marginBottom: 'var(--space-5)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-3)' }}>
          <SourceIcon
            name={activeSource?.name || activeSourceId}
            icon={activeSource?.icon}
            size={36}
          />
          <div>
            <h1
              className="font-display"
              style={{
                fontSize: 'clamp(1.35rem, 2.5vw, 1.85rem)',
                fontWeight: 800,
                lineHeight: 1.15,
              }}
            >
              {activeSource?.name || activeSourceId}
            </h1>
            <p style={{ fontSize: 'var(--text-xs)', color: 'var(--text-muted)' }}>
              Katalog manga langsung dari sumber terpilih
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setSourcePickerOpen(true)}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 'var(--space-2)',
            minHeight: 40,
            padding: '0 var(--space-4)',
            borderRadius: 'var(--radius-full)',
            background: 'var(--bg-surface)',
            border: '1px solid var(--border-default)',
            fontSize: 'var(--text-sm)',
            fontWeight: 600,
            color: 'var(--text-primary)',
          }}
        >
          <Layers size={15} aria-hidden="true" />
          Ganti Sumber
        </button>
      </section>

      {/* Continue Reading */}
      {continueReading.length > 0 && (
        <section style={{ marginBottom: 'var(--space-8)' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 'var(--space-4)' }}>
            <h2 style={{ fontSize: 'var(--text-base)', fontWeight: 700 }}>Lanjutkan Membaca</h2>
            <Link
              to="/history"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 'var(--space-1)',
                fontSize: 'var(--text-xs)',
                color: 'var(--text-secondary)',
                fontWeight: 600,
              }}
            >
              Semua
              <ChevronRight size={13} aria-hidden="true" />
            </Link>
          </div>
          <div className="cr-grid">
            {continueReading.map((entry) => (
              <ContinueReadingCard key={`${entry.source}-${entry.slug}`} entry={entry} />
            ))}
          </div>
        </section>
      )}

      {/* Controls: Dynamic Sort Tabs + Softkomik Category Filter */}
      <section
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 'var(--space-3)',
          marginBottom: 'var(--space-6)',
        }}
      >
        <SortTabs
          sorts={availableSorts}
          activeSort={activeSort}
          onChange={(sortId) => setActiveSort(sortId)}
        />

        {activeSourceId === 'softkomik' && (
          <div
            role="group"
            aria-label="Filter kategori Softkomik"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 'var(--space-1)',
              background: 'var(--bg-surface)',
              padding: 4,
              borderRadius: 'var(--radius-full)',
              border: '1px solid var(--border-subtle)',
            }}
          >
            {SOFTKOMIK_CATEGORIES.map((cat) => {
              const active = softkomikCategory === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => handleSelectCategory(cat.id)}
                  style={{
                    minHeight: 34,
                    padding: '0 var(--space-3)',
                    borderRadius: 'var(--radius-full)',
                    fontSize: 'var(--text-xs)',
                    fontWeight: active ? 700 : 500,
                    background: active ? 'var(--bg-surface-hover)' : 'transparent',
                    color: active ? 'var(--text-primary)' : 'var(--text-secondary)',
                  }}
                >
                  {cat.label}
                </button>
              );
            })}
          </div>
        )}
      </section>

      {/* NSFW Confirmation Banner */}
      {pendingNsfwCat && (
        <div
          role="dialog"
          aria-label="Konfirmasi konten dewasa"
          className="animate-enter"
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 'var(--space-4)',
            padding: 'var(--space-4) var(--space-5)',
            marginBottom: 'var(--space-6)',
            borderRadius: 'var(--radius-lg)',
            background: 'var(--accent-amber-soft)',
            border: '1px solid rgba(233, 168, 76, 0.35)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-3)' }}>
            <AlertTriangle size={22} color="var(--accent-amber)" aria-hidden="true" />
            <div>
              <p style={{ fontSize: 'var(--text-sm)', fontWeight: 700, color: 'var(--text-primary)' }}>
                Konfirmasi Konten Dewasa (18+)
              </p>
              <p style={{ fontSize: 'var(--text-xs)', color: 'var(--text-secondary)' }}>
                Kategori ini dapat menampilkan materi sensitif atau dewasa. Lanjutkan hanya jika Anda berusia 18+.
              </p>
            </div>
          </div>
          <div style={{ display: 'flex', gap: 'var(--space-2)' }}>
            <button
              type="button"
              onClick={() => setPendingNsfwCat(null)}
              style={{
                minHeight: 40,
                padding: '0 var(--space-4)',
                borderRadius: 'var(--radius-md)',
                background: 'var(--bg-surface)',
                border: '1px solid var(--border-default)',
                fontSize: 'var(--text-xs)',
                fontWeight: 600,
              }}
            >
              Batal
            </button>
            <button
              type="button"
              onClick={() => {
                confirmNsfw();
                setSoftkomikCategory(pendingNsfwCat);
                setPendingNsfwCat(null);
              }}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 'var(--space-1)',
                minHeight: 40,
                padding: '0 var(--space-4)',
                borderRadius: 'var(--radius-md)',
                background: 'var(--accent-primary)',
                color: 'var(--text-on-accent)',
                fontSize: 'var(--text-xs)',
                fontWeight: 700,
              }}
            >
              <ShieldCheck size={15} aria-hidden="true" />
              Saya 18+, Tampilkan
            </button>
          </div>
        </div>
      )}

      {/* Listing Content */}
      {loading || sourcesLoading ? (
        <MangaGridSkeleton count={12} />
      ) : error ? (
        <ErrorState error={error} onRetry={() => loadPage(1, false)} />
      ) : items.length === 0 ? (
        <EmptyState
          title="Belum ada manga"
          description="Sumber ini tidak mengembalikan daftar manga untuk kategori atau urutan yang dipilih."
          action={
            <button
              type="button"
              onClick={() => setSourcePickerOpen(true)}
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
              Pilih Sumber Lain
            </button>
          }
        />
      ) : (
        <>
          <div className="manga-grid animate-enter">
            {items.map((item, idx) => (
              <MangaCard
                key={item.slug || idx}
                manga={item}
                sourceId={activeSourceId}
                priority={idx < 18}
              />
            ))}
          </div>

          <InfiniteScrollSentinel
            pagination={pagination}
            loadingMore={loadingMore}
            onLoadMore={(nextPage) => loadPage(nextPage, true)}
          />
        </>
      )}
    </div>
  );
}
