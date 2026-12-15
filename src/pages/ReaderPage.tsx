import {
  ArrowLeftToLine,
  ArrowRightToLine,
  ChevronLeft,
  ChevronRight,
  Home,
  Info,
  Maximize2,
  Minimize2,
  MoveVertical,
  RefreshCw,
  Scan,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import {
  extractChapterSegment,
  fetchChapterPages,
  fetchMangaDetail,
  getPageImageCandidates,
  MULTI_CDN_CONFIG,
  SLOW_CHAPTER_SOURCES,
} from '../api/client';
import type { ChapterItem, ChapterPagesData } from '../api/types';
import { useApp } from '../context/AppContext';
import { ErrorState } from '../components/ErrorState';
import { SmartImage } from '../components/SmartImage';
import './ReaderPage.css';

interface LocationState {
  chapters?: ChapterItem[];
  mangaTitle?: string;
  cover?: string;
}

type ReadMode = 'rtl' | 'vertical' | 'ltr';
type WidthMode = 'compact' | 'standard' | 'wide';

const WIDTH_LABELS: Record<WidthMode, string> = {
  compact: 'Lebar: 700px',
  standard: 'Lebar: 860px',
  wide: 'Lebar: 1120px',
};

export function ReaderPage() {
  const { source = '', slug = '', chapter = '' } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const state = (location.state as LocationState | null) || null;
  const { history, saveHistory, updateHistoryProgress } = useApp();

  const [chapters, setChapters] = useState<ChapterItem[]>(state?.chapters || []);
  const [mangaTitle, setMangaTitle] = useState<string>(state?.mangaTitle || '');
  const [mangaCover, setMangaCover] = useState<string | undefined>(state?.cover);
  const [data, setData] = useState<ChapterPagesData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);

  const cdnConfig = MULTI_CDN_CONFIG[source];
  const [selectedCdn, setSelectedCdn] = useState<string>(cdnConfig?.defaults[0] || '');

  const [dockVisible, setDockVisible] = useState(true);
  const [panelOpen, setPanelOpen] = useState(false);
  const [readMode, setReadMode] = useState<ReadMode>('vertical');
  const [widthMode, setWidthMode] = useState<WidthMode>('standard');
  const [currentPageIdx, setCurrentPageIdx] = useState(0);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [scrollProgress, setScrollProgress] = useState(0);
  const lastScrollY = useRef(0);
  const canvasRef = useRef<HTMLElement>(null);
  const restoredKeyRef = useRef<string>('');
  const isRestoringRef = useRef(false);
  const canSaveProgressRef = useRef(false);
  const panelOpenRef = useRef(panelOpen);
  panelOpenRef.current = panelOpen;
  const progressSaveTimerRef = useRef<number | null>(null);
  const [eagerLimit, setEagerLimit] = useState(3);

  useEffect(() => {
    setSelectedCdn(MULTI_CDN_CONFIG[source]?.defaults[0] || '');
  }, [source]);

  useEffect(() => {
    if (state?.chapters && state.chapters.length > 0) {
      setChapters(state.chapters);
      if (state.mangaTitle) setMangaTitle(state.mangaTitle);
      return;
    }
    if (!source || !slug) return;
    const controller = new AbortController();
    fetchMangaDetail(source, slug, controller.signal)
      .then((detail) => {
        setChapters(detail.chapters || []);
        if (detail.title) setMangaTitle(detail.title);
        if (detail.cover) setMangaCover(detail.cover);
      })
      .catch(() => {
        // Non-blocking
      });
    return () => controller.abort();
  }, [source, slug, state?.chapters, state?.mangaTitle]);

  const loadChapter = useCallback(
    (signal?: AbortSignal) => {
      if (!source || !slug || !chapter) return;
      setLoading(true);
      setError(null);
      setCurrentPageIdx(0);
      window.scrollTo({ top: 0 });

      const options: { cdn?: string; server?: string; signal?: AbortSignal } = { signal };
      if (cdnConfig && selectedCdn) {
        if (cdnConfig.param === 'cdn') options.cdn = selectedCdn;
        if (cdnConfig.param === 'server') options.server = selectedCdn;
      }

      fetchChapterPages(source, slug, chapter, options)
        .then((res) => {
          setData(res);
        })
        .catch((err) => {
          if (err instanceof DOMException && err.name === 'AbortError') return;
          setError(err);
        })
        .finally(() => {
          if (!signal?.aborted) setLoading(false);
        });
    },
    [source, slug, chapter, cdnConfig, selectedCdn],
  );

  useEffect(() => {
    const controller = new AbortController();
    loadChapter(controller.signal);
    return () => controller.abort();
  }, [loadChapter]);

  // Save reading history when chapter loads successfully
  useEffect(() => {
    if (!data || !source || !slug || !chapter) return;
    const title = mangaTitle || data.title || '';
    const chapterTitle = data.title || `Chapter ${chapter}`;
    saveHistory({
      source,
      slug,
      title,
      cover: mangaCover,
      chapter,
      chapterTitle,
    });
  }, [data, source, slug, chapter, mangaTitle, mangaCover, saveHistory]);

  // Restore saved scroll position or page index once chapter pages render
  useEffect(() => {
    if (loading || !data?.pages?.length || !source || !slug || !chapter) return;
    const key = `${source}::${slug}::${chapter}`;
    if (restoredKeyRef.current === key) return;
    restoredKeyRef.current = key;

    const saved = history.find(
      (h) => h.source === source && h.slug === slug && h.chapter === chapter,
    );
    if (!saved) {
      canSaveProgressRef.current = true;
      return;
    }

    if (saved.readMode) {
      setReadMode(saved.readMode);
    }

    if (saved.readMode && saved.readMode !== 'vertical') {
      const targetIdx = Math.min(Math.max(0, saved.pageIdx ?? 0), data.pages.length - 1);
      setCurrentPageIdx(targetIdx);
      canSaveProgressRef.current = true;
      return;
    }

    const targetPageIdx =
      typeof saved.pageIdx === 'number'
        ? Math.min(Math.max(0, saved.pageIdx), data.pages.length - 1)
        : null;
    const pageOffsetRatio = saved.pageOffsetRatio ?? 0;
    const ratio = saved.scrollRatio ?? 0;

    if ((targetPageIdx === null || (targetPageIdx === 0 && pageOffsetRatio <= 0.02)) && ratio <= 0.02) {
      canSaveProgressRef.current = true;
      return;
    }

    if (targetPageIdx !== null) {
      setCurrentPageIdx(targetPageIdx);
      setEagerLimit((prev) => Math.max(prev, targetPageIdx + 5));
    }

    let cancelled = false;
    isRestoringRef.current = true;
    canSaveProgressRef.current = false;

    const applyScroll = () => {
      if (cancelled) return;
      if (targetPageIdx !== null && canvasRef.current) {
        const el = canvasRef.current.querySelector<HTMLElement>(
          `[data-page-idx="${targetPageIdx}"]`,
        );
        if (el) {
          const targetY = Math.round(el.offsetTop + pageOffsetRatio * el.offsetHeight);
          window.scrollTo({ top: targetY, behavior: 'auto' });
          return;
        }
      }
      const docHeight = document.documentElement.scrollHeight - window.innerHeight;
      if (docHeight > 0 && ratio > 0) {
        window.scrollTo({ top: Math.round(ratio * docHeight), behavior: 'auto' });
      }
    };

    const stopRestore = () => {
      cancelled = true;
      isRestoringRef.current = false;
      canSaveProgressRef.current = true;
    };
    window.addEventListener('wheel', stopRestore, { passive: true, once: true });
    window.addEventListener('touchstart', stopRestore, { passive: true, once: true });
    window.addEventListener('pointerdown', stopRestore, { passive: true, once: true });

    const raf = window.requestAnimationFrame(applyScroll);
    const observer =
      typeof ResizeObserver !== 'undefined' && canvasRef.current
        ? new ResizeObserver(() => applyScroll())
        : null;
    if (observer && canvasRef.current) {
      observer.observe(canvasRef.current);
    }
    const stopTimer = window.setTimeout(() => {
      observer?.disconnect();
      isRestoringRef.current = false;
      canSaveProgressRef.current = true;
    }, 6000);

    return () => {
      cancelled = true;
      isRestoringRef.current = false;
      canSaveProgressRef.current = true;
      window.cancelAnimationFrame(raf);
      window.clearTimeout(stopTimer);
      observer?.disconnect();
      window.removeEventListener('wheel', stopRestore);
      window.removeEventListener('touchstart', stopRestore);
      window.removeEventListener('pointerdown', stopRestore);
    };
  }, [loading, data, source, slug, chapter, history]);

  // Track fullscreen state
  useEffect(() => {
    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen().catch(() => {});
    } else {
      document.exitFullscreen().catch(() => {});
    }
  };

  const cycleWidthMode = () => {
    setWidthMode((prev) =>
      prev === 'compact' ? 'standard' : prev === 'standard' ? 'wide' : 'compact',
    );
  };

  const measureVerticalProgress = useCallback(() => {
    const y = window.scrollY;
    const docHeight = document.documentElement.scrollHeight - window.innerHeight;
    const scrollRatio = docHeight > 0 ? Math.min(1, Math.max(0, y / docHeight)) : 0;

    let pageIdx = 0;
    let pageOffsetRatio = 0;
    if (canvasRef.current) {
      const wraps = canvasRef.current.querySelectorAll<HTMLElement>('[data-page-idx]');
      for (const el of wraps) {
        const rect = el.getBoundingClientRect();
        if (rect.bottom > 40) {
          pageIdx = Number(el.dataset.pageIdx || 0);
          pageOffsetRatio = Math.max(0, Math.min(1, -rect.top / Math.max(1, rect.height)));
          break;
        }
      }
    }
    return { scrollRatio, pageIdx, pageOffsetRatio };
  }, []);

  const jumpToPage = useCallback(
    (targetIdx: number) => {
      const total = data?.pages?.length || 0;
      if (!total) return;
      const clamped = Math.min(Math.max(0, targetIdx), total - 1);
      setCurrentPageIdx(clamped);

      if (readMode === 'vertical' && canvasRef.current) {
        setEagerLimit((prev) => Math.max(prev, clamped + 4));
        const el = canvasRef.current.querySelector<HTMLElement>(`[data-page-idx="${clamped}"]`);
        if (el) {
          window.scrollTo({ top: el.offsetTop, behavior: 'auto' });
        }
      }
    },
    [data?.pages?.length, readMode],
  );

  // Scroll progress, auto-hide dock, and flush progress on leave/unmount
  useEffect(() => {
    const flushProgress = () => {
      if (!canSaveProgressRef.current || isRestoringRef.current || readMode !== 'vertical') return;
      if (!data?.pages?.length || !source || !slug || !chapter) return;
      const { scrollRatio, pageIdx, pageOffsetRatio } = measureVerticalProgress();
      updateHistoryProgress(source, slug, chapter, {
        scrollRatio,
        pageIdx,
        pageOffsetRatio,
        readMode: 'vertical',
      });
    };

    const onScroll = () => {
      if (readMode !== 'vertical') return;
      const y = window.scrollY;
      const docHeight = document.documentElement.scrollHeight - window.innerHeight;
      const ratio = docHeight > 0 ? Math.min(1, Math.max(0, y / docHeight)) : 0;
      setScrollProgress(Math.round(ratio * 100));

      if (!isRestoringRef.current) {
        const { pageIdx } = measureVerticalProgress();
        setCurrentPageIdx(pageIdx);
      }

      if (canSaveProgressRef.current && !isRestoringRef.current && data?.pages?.length && source && slug && chapter) {
        if (progressSaveTimerRef.current) {
          window.clearTimeout(progressSaveTimerRef.current);
        }
        progressSaveTimerRef.current = window.setTimeout(flushProgress, 250);
      }

      if (!panelOpenRef.current) {
        if (y > lastScrollY.current + 24 && y > 120) {
          setDockVisible(false);
        } else if (y < lastScrollY.current - 24 || y < 60) {
          setDockVisible(true);
        }
      }
      lastScrollY.current = y;
    };

    const onVisibilityChange = () => {
      if (document.visibilityState === 'hidden') flushProgress();
    };

    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('pagehide', flushProgress);
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => {
      flushProgress();
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('pagehide', flushProgress);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      if (progressSaveTimerRef.current) {
        window.clearTimeout(progressSaveTimerRef.current);
      }
    };
  }, [
    readMode,
    data?.pages?.length,
    source,
    slug,
    chapter,
    measureVerticalProgress,
    updateHistoryProgress,
  ]);

  // Update progress bar & persist page index in single-page modes
  useEffect(() => {
    if (readMode === 'vertical') return;
    const total = data?.pages?.length || 0;
    if (total > 0) {
      setScrollProgress(Math.round(((currentPageIdx + 1) / total) * 100));
      if (source && slug && chapter) {
        updateHistoryProgress(source, slug, chapter, {
          pageIdx: currentPageIdx,
          readMode,
        });
      }
    }
  }, [readMode, currentPageIdx, data?.pages?.length, source, slug, chapter, updateHistoryProgress]);

  const { prevChapter, nextChapter } = useMemo(() => {
    if (!chapters.length) return { prevChapter: null, nextChapter: null };
    const idx = chapters.findIndex((c) => extractChapterSegment(slug, c) === chapter);
    if (idx === -1) return { prevChapter: null, nextChapter: null };
    return {
      prevChapter: idx < chapters.length - 1 ? chapters[idx + 1] : null,
      nextChapter: idx > 0 ? chapters[idx - 1] : null,
    };
  }, [chapters, slug, chapter]);

  const goToChapter = useCallback(
    (ch: ChapterItem | null) => {
      if (!ch) return;
      const segment = extractChapterSegment(slug, ch);
      navigate(
        `/read/${encodeURIComponent(source)}/${encodeURIComponent(slug)}/${encodeURIComponent(segment)}`,
        { state: { chapters, mangaTitle } },
      );
    },
    [navigate, source, slug, chapters, mangaTitle],
  );

  // Keyboard navigation
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLSelectElement || e.target instanceof HTMLInputElement) return;
      if (e.key === 'Escape' && panelOpen) {
        setPanelOpen(false);
        return;
      }
      const total = data?.pages?.length || 0;
      if (readMode === 'vertical') {
        if (e.key === 'ArrowLeft' && prevChapter) goToChapter(prevChapter);
        if (e.key === 'ArrowRight' && nextChapter) goToChapter(nextChapter);
      } else if (total > 0) {
        const goNextPage = () => {
          if (currentPageIdx < total - 1) setCurrentPageIdx((p) => p + 1);
          else if (nextChapter) goToChapter(nextChapter);
        };
        const goPrevPage = () => {
          if (currentPageIdx > 0) setCurrentPageIdx((p) => p - 1);
          else if (prevChapter) goToChapter(prevChapter);
        };
        if (e.key === 'ArrowRight') {
          if (readMode === 'ltr') goNextPage();
          else goPrevPage();
        } else if (e.key === 'ArrowLeft') {
          if (readMode === 'ltr') goPrevPage();
          else goNextPage();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [panelOpen, readMode, currentPageIdx, data?.pages?.length, prevChapter, nextChapter, goToChapter]);

  const cdnOptions = useMemo(() => {
    const raw =
      data?.availableCdns?.length
        ? data.availableCdns
        : data?.availableServers?.length
          ? data.availableServers
          : cdnConfig?.defaults || [];
    return raw.map((opt) =>
      typeof opt === 'string' ? { id: opt, name: opt } : { id: opt.id, name: opt.name || opt.id },
    );
  }, [data?.availableCdns, data?.availableServers, cdnConfig]);

  const isSlowSource = SLOW_CHAPTER_SOURCES.has(source);
  const detailUrl = `/manga/${encodeURIComponent(source)}/${encodeURIComponent(slug)}`;
  const totalPages = data?.pages?.length || 0;
  const displayTitle = mangaTitle || data?.title || `Chapter ${chapter}`;

  return (
    <div className="reader-root">
      {/* Slim Top Progress Indicator */}
      <div className="reader-progress-track" aria-hidden="true">
        <div className="reader-progress-fill" style={{ width: `${scrollProgress}%` }} />
      </div>

      {/* Floating Right Icon Dock (atsu.moe style) */}
      {!panelOpen && (
        <aside
          aria-label="Kontrol cepat reader"
          className={`reader-dock ${dockVisible ? '' : 'is-hidden'}`}
        >
          <button
            type="button"
            className="reader-dock-btn"
            onClick={() => setPanelOpen(true)}
            title="Pengaturan & Navigasi Chapter"
            aria-label="Buka pengaturan reader"
          >
            <SlidersHorizontal size={17} aria-hidden="true" />
          </button>

          <button
            type="button"
            className={`reader-dock-btn ${isFullscreen ? 'is-active' : ''}`}
            onClick={toggleFullscreen}
            title={isFullscreen ? 'Keluar Layar Penuh' : 'Layar Penuh'}
            aria-label={isFullscreen ? 'Keluar layar penuh' : 'Mode layar penuh'}
          >
            {isFullscreen ? <Minimize2 size={17} aria-hidden="true" /> : <Maximize2 size={17} aria-hidden="true" />}
          </button>

          <Link
            to={detailUrl}
            className="reader-dock-btn"
            title="Detail Manga & Daftar Chapter"
            aria-label="Detail manga"
          >
            <Info size={17} aria-hidden="true" />
          </Link>

          <Link
            to="/"
            className="reader-dock-btn"
            title="Beranda"
            aria-label="Kembali ke beranda"
          >
            <Home size={17} aria-hidden="true" />
          </Link>

          <button
            type="button"
            className="reader-dock-btn"
            onClick={cycleWidthMode}
            title={WIDTH_LABELS[widthMode]}
            aria-label={`Ubah lebar halaman (${WIDTH_LABELS[widthMode]})`}
          >
            <Scan size={17} aria-hidden="true" />
          </button>

          <button
            type="button"
            className="reader-dock-btn"
            onClick={() => loadChapter()}
            title="Muat Ulang Chapter"
            aria-label="Muat ulang chapter"
          >
            <RefreshCw size={16} aria-hidden="true" />
          </button>
        </aside>
      )}

      {/* Floating Compact Control Popover */}
      {panelOpen && (
        <section
          role="dialog"
          aria-label="Pengaturan reader"
          className="reader-popover"
        >
          <div className="reader-pop-header">
            <h1 className="reader-pop-title" title={displayTitle}>
              {displayTitle}
            </h1>
            <button
              type="button"
              className="reader-pop-close"
              onClick={() => setPanelOpen(false)}
              aria-label="Tutup pengaturan reader"
            >
              <X size={16} aria-hidden="true" />
            </button>
          </div>

          {/* Reading Mode */}
          <div className="reader-mode-row" role="group" aria-label="Mode baca">
            <button
              type="button"
              className={`reader-mode-btn ${readMode === 'rtl' ? 'is-active' : ''}`}
              onClick={() => setReadMode('rtl')}
              title="Halaman Tunggal (Kanan ke Kiri)"
            >
              <ArrowLeftToLine size={15} aria-hidden="true" />
              <span>RTL</span>
            </button>
            <button
              type="button"
              className={`reader-mode-btn ${readMode === 'vertical' ? 'is-active' : ''}`}
              onClick={() => setReadMode('vertical')}
              title="Gulir Vertikal (Webtoon)"
            >
              <MoveVertical size={15} aria-hidden="true" />
              <span>Vertikal</span>
            </button>
            <button
              type="button"
              className={`reader-mode-btn ${readMode === 'ltr' ? 'is-active' : ''}`}
              onClick={() => setReadMode('ltr')}
              title="Halaman Tunggal (Kiri ke Kanan)"
            >
              <ArrowRightToLine size={15} aria-hidden="true" />
              <span>LTR</span>
            </button>
          </div>

          {/* Chapter Navigation + Dropdown */}
          <div className="reader-ch-row">
            <button
              type="button"
              className="reader-ch-arrow"
              disabled={!prevChapter}
              onClick={() => goToChapter(prevChapter)}
              aria-label="Chapter sebelumnya"
              title="Chapter sebelumnya"
            >
              <ChevronLeft size={16} aria-hidden="true" />
            </button>

            <select
              aria-label="Pilih chapter"
              className="reader-pop-select"
              value={chapter}
              onChange={(e) => {
                const target = chapters.find(
                  (c) => extractChapterSegment(slug, c) === e.target.value,
                );
                if (target) goToChapter(target);
              }}
            >
              {chapters.length > 0 ? (
                chapters.map((c) => {
                  const seg = extractChapterSegment(slug, c);
                  return (
                    <option key={seg} value={seg}>
                      {c.title}
                    </option>
                  );
                })
              ) : (
                <option value={chapter}>Chapter {chapter}</option>
              )}
            </select>

            <button
              type="button"
              className="reader-ch-arrow"
              disabled={!nextChapter}
              onClick={() => goToChapter(nextChapter)}
              aria-label="Chapter berikutnya"
              title="Chapter berikutnya"
            >
              <ChevronRight size={16} aria-hidden="true" />
            </button>
          </div>

          {/* Width Mode + Progress */}
          <div className="reader-pop-row">
            <select
              aria-label="Lebar tampilan"
              className="reader-pop-select"
              value={widthMode}
              onChange={(e) => setWidthMode(e.target.value as WidthMode)}
            >
              <option value="compact">Lebar: 700px</option>
              <option value="standard">Lebar: 860px</option>
              <option value="wide">Lebar: 1120px</option>
            </select>
            <span className="reader-pop-stat">
              {readMode === 'vertical'
                ? `${scrollProgress}%`
                : `${currentPageIdx + 1}/${totalPages || 1}`}
            </span>
          </div>

          {/* CDN / Server Switcher (Softkomik / Shinigami / Komiku) */}
          {cdnConfig && cdnOptions.length > 0 && (
            <select
              aria-label={`Pilih ${cdnConfig.label}`}
              className="reader-pop-select reader-cdn-select"
              value={selectedCdn}
              onChange={(e) => setSelectedCdn(e.target.value)}
            >
              {cdnOptions.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {cdnConfig.label}: {opt.name}
                </option>
              ))}
            </select>
          )}
        </section>
      )}

      {/* Main Reader Canvas */}
      <main
        ref={canvasRef}
        className={`reader-canvas width-${widthMode}`}
        onClick={() => {
          if (panelOpen) {
            setPanelOpen(false);
          } else {
            setDockVisible((v) => !v);
          }
        }}
      >
        {loading ? (
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              minHeight: '85dvh',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 'var(--space-4)',
              padding: 'var(--space-6)',
              textAlign: 'center',
            }}
          >
            <div className="reader-spinner" role="status" aria-label="Memuat halaman chapter" />
            <div>
              <p style={{ fontSize: 'var(--text-base)', fontWeight: 700 }}>
                Memuat Halaman Chapter...
              </p>
              <p
                style={{
                  fontSize: 'var(--text-sm)',
                  color: 'var(--text-secondary)',
                  maxWidth: '44ch',
                  marginTop: 'var(--space-1)',
                }}
              >
                {isSlowSource
                  ? `Sumber ${source} memerlukan verifikasi browser (estimasi 15–60 detik). Mohon tunggu sebentar.`
                  : 'Mengambil gambar chapter melalui proxy aman...'}
              </p>
            </div>
          </div>
        ) : error ? (
          <div
            style={{ width: '100%', paddingInline: 'var(--space-4)', paddingTop: 'var(--space-10)' }}
            onClick={(e) => e.stopPropagation()}
          >
            <ErrorState
              error={error}
              onRetry={() => loadChapter()}
              action={
                <Link
                  to={detailUrl}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    minHeight: 44,
                    padding: '0 var(--space-5)',
                    borderRadius: 'var(--radius-md)',
                    background: 'var(--bg-surface-elevated)',
                    border: '1px solid var(--border-default)',
                    fontSize: 'var(--text-sm)',
                    fontWeight: 600,
                  }}
                >
                  Kembali ke Detail
                </Link>
              }
            />
          </div>
        ) : !data?.pages || data.pages.length === 0 ? (
          <div
            style={{ width: '100%', paddingInline: 'var(--space-4)', paddingTop: 'var(--space-10)' }}
            onClick={(e) => e.stopPropagation()}
          >
            <ErrorState
              error={new Error('Halaman chapter kosong atau tidak tersedia.')}
              onRetry={() => loadChapter()}
            />
          </div>
        ) : readMode === 'vertical' ? (
          <>
            {data.pages.map((page, idx) => {
              const { primary, fallback } = getPageImageCandidates(page);
              return (
                <div key={`${page.page}-${idx}`} data-page-idx={idx} className="reader-page-wrap">
                  <SmartImage
                    primarySrc={primary}
                    fallbackSrc={fallback}
                    alt={`Halaman ${page.page || idx + 1}`}
                    loadingLabel={`Memuat halaman ${page.page || idx + 1}...`}
                    className="reader-page-img"
                    loading={idx < eagerLimit ? 'eager' : 'lazy'}
                  />
                </div>
              );
            })}

            <div className="reader-end-nav" onClick={(e) => e.stopPropagation()}>
              <p style={{ fontSize: 'var(--text-xs)', color: 'var(--text-muted)' }}>
                Akhir dari {data.title || `Chapter ${chapter}`}
              </p>
              <div style={{ display: 'flex', gap: 'var(--space-2)', flexWrap: 'wrap', justifyContent: 'center' }}>
                <button
                  type="button"
                  disabled={!prevChapter}
                  onClick={() => goToChapter(prevChapter)}
                  className="reader-nav-btn"
                >
                  <ChevronLeft size={15} aria-hidden="true" />
                  Sebelumnya
                </button>
                <Link to={detailUrl} className="reader-nav-btn">
                  Daftar Chapter
                </Link>
                <button
                  type="button"
                  disabled={!nextChapter}
                  onClick={() => goToChapter(nextChapter)}
                  className="reader-nav-btn is-primary"
                >
                  Berikutnya
                  <ChevronRight size={15} aria-hidden="true" />
                </button>
              </div>
            </div>
          </>
        ) : (
          /* Single-page RTL / LTR mode */
          <div
            className="reader-single-page"
            onClick={(e) => {
              e.stopPropagation();
              if (panelOpen) {
                setPanelOpen(false);
                return;
              }
              const rect = e.currentTarget.getBoundingClientRect();
              const clickLeft = e.clientX - rect.left < rect.width / 2;
              const forward = readMode === 'ltr' ? !clickLeft : clickLeft;
              if (forward) {
                if (currentPageIdx < totalPages - 1) setCurrentPageIdx((p) => p + 1);
                else if (nextChapter) goToChapter(nextChapter);
              } else {
                if (currentPageIdx > 0) setCurrentPageIdx((p) => p - 1);
                else if (prevChapter) goToChapter(prevChapter);
              }
            }}
          >
            {(() => {
              const page = data.pages[currentPageIdx] || data.pages[0];
              const { primary, fallback } = getPageImageCandidates(page);
              return (
                <SmartImage
                  primarySrc={primary}
                  fallbackSrc={fallback}
                  alt={`Halaman ${page.page || currentPageIdx + 1}`}
                  className="reader-page-img"
                  loading="eager"
                />
              );
            })()}
          </div>
        )}
      </main>

      {/* Bottom Floating Progress Control */}
      {!loading && !error && totalPages > 0 && (
        <div
          role="region"
          aria-label="Kontrol progres baca"
          className={`reader-bottom-pill ${dockVisible || panelOpen ? '' : 'is-hidden'}`}
          onClick={(e) => e.stopPropagation()}
        >
          <button
            type="button"
            className="reader-pill-arrow"
            disabled={!prevChapter}
            onClick={() => goToChapter(prevChapter)}
            aria-label="Chapter sebelumnya"
            title="Chapter sebelumnya"
          >
            <ChevronLeft size={16} aria-hidden="true" />
          </button>

          <input
            type="range"
            min={0}
            max={Math.max(0, totalPages - 1)}
            value={Math.min(currentPageIdx, Math.max(0, totalPages - 1))}
            onChange={(e) => jumpToPage(Number(e.target.value))}
            aria-label="Geser ke halaman"
            className="reader-pill-range"
          />

          <span className="reader-pill-label">
            {currentPageIdx + 1}/{totalPages}
          </span>

          <button
            type="button"
            className="reader-pill-arrow"
            disabled={!nextChapter}
            onClick={() => goToChapter(nextChapter)}
            aria-label="Chapter berikutnya"
            title="Chapter berikutnya"
          >
            <ChevronRight size={16} aria-hidden="true" />
          </button>
        </div>
      )}
    </div>
  );
}
