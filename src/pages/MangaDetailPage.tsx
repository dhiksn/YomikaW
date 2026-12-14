import { ArrowDownUp, ArrowLeft, BookOpen, ChevronDown, ChevronUp, Search, Star } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  extractChapterSegment,
  fetchMangaDetail,
  getCoverImageCandidates,
} from '../api/client';
import type { MangaDetail } from '../api/types';
import { ErrorState } from '../components/ErrorState';
import { MangaCard } from '../components/MangaCard';
import { MangaDetailSkeleton } from '../components/Skeleton';
import { SmartImage } from '../components/SmartImage';
import { useApp } from '../context/AppContext';
import './MangaDetailPage.css';

export function MangaDetailPage() {
  const { source = '', slug = '' } = useParams();
  const navigate = useNavigate();
  const { setActiveSourceId, history } = useApp();

  const [detail, setDetail] = useState<MangaDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);

  const [synopsisExpanded, setSynopsisExpanded] = useState(false);
  const [chapterQuery, setChapterQuery] = useState('');
  const [sortDesc, setSortDesc] = useState(true); // chapters[0] is latest

  const loadDetail = useCallback(
    (signal?: AbortSignal) => {
      if (!source || !slug) return;
      setLoading(true);
      setError(null);
      fetchMangaDetail(source, slug, signal)
        .then((data) => {
          setDetail(data);
        })
        .catch((err) => {
          if (err instanceof DOMException && err.name === 'AbortError') return;
          setError(err);
        })
        .finally(() => {
          if (!signal?.aborted) setLoading(false);
        });
    },
    [source, slug],
  );

  useEffect(() => {
    if (source) setActiveSourceId(source);
    const controller = new AbortController();
    loadDetail(controller.signal);
    return () => controller.abort();
  }, [source, setActiveSourceId, loadDetail]);

  const orderedChapters = useMemo(() => {
    const list = detail?.chapters ?? [];
    const base = sortDesc ? list : [...list].reverse();
    const q = chapterQuery.trim().toLowerCase();
    if (!q) return base;
    return base.filter(
      (c) =>
        c.title.toLowerCase().includes(q) ||
        (c.chapter && String(c.chapter).toLowerCase().includes(q)),
    );
  }, [detail?.chapters, sortDesc, chapterQuery]);

  if (loading) return <MangaDetailSkeleton />;
  if (error || !detail) {
    return (
      <div className="container" style={{ paddingBlock: 'var(--space-6)' }}>
        <ErrorState error={error} onRetry={() => loadDetail()} />
      </div>
    );
  }

  const { primary: coverPrimary, fallback: coverFallback } = getCoverImageCandidates(detail.cover);
  const ratingNum =
    detail.rating !== null && detail.rating !== undefined && detail.rating !== ''
      ? Number(detail.rating)
      : NaN;
  const hasRating = !Number.isNaN(ratingNum) && ratingNum > 0;

  const latestChapter = detail.chapters[0];
  const firstChapter = detail.chapters[detail.chapters.length - 1];
  const historyEntry = history.find((h) => h.source === source && h.slug === slug);

  const makeChapterUrl = (ch: typeof latestChapter) => {
    const segment = extractChapterSegment(slug, ch);
    return `/read/${encodeURIComponent(source)}/${encodeURIComponent(slug)}/${encodeURIComponent(segment)}`;
  };

  const chapterLinkState = {
    chapters: detail.chapters,
    mangaTitle: detail.title,
    cover: detail.cover,
  };

  return (
    <div className="animate-enter">
      {/* Hero Section */}
      <section className="md-hero">
        {coverPrimary && (
          <div
            className="md-hero-bg"
            style={{ backgroundImage: `url(${coverPrimary})` }}
            aria-hidden="true"
          />
        )}
        <div className="md-hero-scrim" aria-hidden="true" />

        <div className="container" style={{ position: 'relative', zIndex: 1 }}>
          <button
            type="button"
            onClick={() => navigate(-1)}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 'var(--space-2)',
              minHeight: 40,
              padding: '0 var(--space-3)',
              marginBottom: 'var(--space-5)',
              borderRadius: 'var(--radius-full)',
              background: 'rgba(19, 19, 23, 0.72)',
              border: '1px solid var(--border-default)',
              fontSize: 'var(--text-xs)',
              fontWeight: 600,
              color: 'var(--text-secondary)',
            }}
          >
            <ArrowLeft size={14} aria-hidden="true" />
            Kembali
          </button>

          <div className="md-hero-grid">
            <div className="md-cover-box">
              <SmartImage
                primarySrc={coverPrimary}
                fallbackSrc={coverFallback}
                alt={`Sampul ${detail.title}`}
                className="md-cover-img"
                loading="eager"
                fetchPriority="high"
                referrerPolicy="no-referrer"
              />
            </div>

            <div className="md-info">
              <div>
                <h1 className="md-title">{detail.title}</h1>
                {detail.altTitle && <p className="md-alt-title">{detail.altTitle}</p>}
              </div>

              <div className="md-pills">
                {hasRating && (
                  <span className="md-pill md-pill-rating">
                    <Star size={12} fill="currentColor" aria-hidden="true" />
                    {ratingNum.toFixed(1)}
                  </span>
                )}
                {detail.type && <span className="md-pill">{detail.type}</span>}
                {detail.status && <span className="md-pill">{detail.status}</span>}
                {detail.author && <span className="md-pill">Pengarang: {detail.author}</span>}
                {detail.artist && detail.artist !== detail.author && (
                  <span className="md-pill">Ilustrator: {detail.artist}</span>
                )}
              </div>

              {detail.genres && detail.genres.length > 0 && (
                <div className="md-genres">
                  {detail.genres.map((g, idx) => {
                    const name = typeof g === 'string' ? g : g.name;
                    const gSlug =
                      typeof g === 'string' ? g.toLowerCase().replace(/\s+/g, '-') : g.slug;
                    return (
                      <Link
                        key={`${gSlug}-${idx}`}
                        to={`/explore?genre=${encodeURIComponent(gSlug)}`}
                        className="md-genre-chip"
                      >
                        {name}
                      </Link>
                    );
                  })}
                </div>
              )}

              {detail.synopsis && (
                <div>
                  <p className={`md-synopsis ${synopsisExpanded ? '' : 'is-collapsed'}`}>
                    {detail.synopsis}
                  </p>
                  {detail.synopsis.length > 180 && (
                    <button
                      type="button"
                      onClick={() => setSynopsisExpanded((v) => !v)}
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 4,
                        marginTop: 'var(--space-1)',
                        fontSize: 'var(--text-xs)',
                        fontWeight: 600,
                        color: 'var(--accent-primary-hover)',
                      }}
                    >
                      {synopsisExpanded ? (
                        <>
                          Tutup sinopsis <ChevronUp size={14} aria-hidden="true" />
                        </>
                      ) : (
                        <>
                          Baca selengkapnya <ChevronDown size={14} aria-hidden="true" />
                        </>
                      )}
                    </button>
                  )}
                </div>
              )}

              {detail.chapters.length > 0 && (
                <div className="md-cta-row">
                  {historyEntry ? (
                    <Link
                      to={`/read/${encodeURIComponent(source)}/${encodeURIComponent(slug)}/${encodeURIComponent(historyEntry.chapter)}`}
                      state={chapterLinkState}
                      className="md-btn-primary"
                    >
                      <BookOpen size={17} aria-hidden="true" />
                      Lanjutkan ({historyEntry.chapterTitle})
                    </Link>
                  ) : (
                    <Link
                      to={makeChapterUrl(firstChapter)}
                      state={chapterLinkState}
                      className="md-btn-primary"
                    >
                      <BookOpen size={17} aria-hidden="true" />
                      Mulai Baca ({firstChapter.title})
                    </Link>
                  )}
                  {latestChapter !== firstChapter && (
                    <Link
                      to={makeChapterUrl(latestChapter)}
                      state={chapterLinkState}
                      className="md-btn-secondary"
                    >
                      Chapter Terbaru ({latestChapter.title})
                    </Link>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Chapter List */}
      <section className="container md-chapters-section">
        <div className="md-chapters-header">
          <h2 className="font-display" style={{ fontSize: 'var(--text-xl)', fontWeight: 700 }}>
            Daftar Chapter{' '}
            <span className="font-mono" style={{ fontSize: 'var(--text-sm)', color: 'var(--text-muted)' }}>
              ({detail.chapters.length})
            </span>
          </h2>

          <div className="md-chapters-controls">
            <div className="md-chapter-search">
              <Search size={14} color="var(--text-muted)" aria-hidden="true" />
              <input
                type="search"
                value={chapterQuery}
                onChange={(e) => setChapterQuery(e.target.value)}
                placeholder="Cari chapter..."
                aria-label="Filter daftar chapter"
              />
            </div>

            <button
              type="button"
              onClick={() => setSortDesc((v) => !v)}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 'var(--space-2)',
                minHeight: 40,
                padding: '0 var(--space-3)',
                borderRadius: 'var(--radius-md)',
                background: 'var(--bg-surface)',
                border: '1px solid var(--border-default)',
                fontSize: 'var(--text-xs)',
                fontWeight: 600,
              }}
            >
              <ArrowDownUp size={14} aria-hidden="true" />
              {sortDesc ? 'Terbaru dulu' : 'Terlama dulu'}
            </button>
          </div>
        </div>

        {orderedChapters.length === 0 ? (
          <p style={{ color: 'var(--text-secondary)', fontSize: 'var(--text-sm)' }}>
            Tidak ada chapter yang cocok.
          </p>
        ) : (
          <div className="md-chapter-grid">
            {orderedChapters.map((ch, idx) => (
              <Link
                key={`${ch.slug}-${idx}`}
                to={makeChapterUrl(ch)}
                state={chapterLinkState}
                className="md-chapter-item"
              >
                <span className="md-chapter-title">{ch.title}</span>
                {ch.date && <span className="md-chapter-date">{ch.date}</span>}
              </Link>
            ))}
          </div>
        )}
      </section>

      {/* Similar Manga */}
      {detail.similar && detail.similar.length > 0 && (
        <section
          className="container"
          style={{
            paddingBottom: 'var(--space-10)',
            borderTop: '1px solid var(--border-subtle)',
            paddingTop: 'var(--space-8)',
          }}
        >
          <h2
            className="font-display"
            style={{
              fontSize: 'var(--text-xl)',
              fontWeight: 700,
              marginBottom: 'var(--space-4)',
            }}
          >
            Manga Serupa
          </h2>
          <div className="manga-grid">
            {detail.similar.map((sim, idx) => (
              <MangaCard key={`${sim.slug}-${idx}`} manga={sim} sourceId={source} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
