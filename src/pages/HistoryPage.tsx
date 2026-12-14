import { BookOpen, Clock, Trash2, X } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { fetchMangaDetail, getCoverImageCandidates } from '../api/client';
import type { ReadingHistoryEntry } from '../api/types';
import { SmartImage } from '../components/SmartImage';
import { useApp } from '../context/AppContext';
import './HistoryPage.css';

function timeAgo(ts: number): string {
  const diff = Date.now() - ts;
  const mins = Math.floor(diff / 60_000);
  if (mins < 1) return 'Baru saja';
  if (mins < 60) return `${mins} menit lalu`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours} jam lalu`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days} hari lalu`;
  return new Date(ts).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' });
}

function HistoryCard({ entry, onRemove }: { entry: ReadingHistoryEntry; onRemove: () => void }) {
  const { primary, fallback } = getCoverImageCandidates(entry.cover);
  const readUrl = `/read/${encodeURIComponent(entry.source)}/${encodeURIComponent(entry.slug)}/${encodeURIComponent(entry.chapter)}`;
  const detailUrl = `/manga/${encodeURIComponent(entry.source)}/${encodeURIComponent(entry.slug)}`;

  return (
    <div className="hc-card">
      <Link to={detailUrl} className="hc-cover-wrap" tabIndex={-1} aria-hidden="true">
        <SmartImage
          primarySrc={primary}
          fallbackSrc={fallback}
          alt={`Sampul ${entry.title}`}
          className="hc-cover-img"
          loading="lazy"
          referrerPolicy="no-referrer"
        />
      </Link>

      <div className="hc-body">
        <Link to={detailUrl} className="hc-title">{entry.title}</Link>
        <p className="hc-chapter">
          {entry.chapterTitle}
          {entry.readMode && entry.readMode !== 'vertical' && typeof entry.pageIdx === 'number'
            ? ` · Hal. ${entry.pageIdx + 1}`
            : typeof entry.scrollRatio === 'number' && entry.scrollRatio > 0.02
              ? ` · ${Math.round(entry.scrollRatio * 100)}%`
              : ''}
        </p>
        <p className="hc-meta">
          <Clock size={11} aria-hidden="true" />
          {timeAgo(entry.readAt)}
          <span aria-hidden="true">·</span>
          <span style={{ textTransform: 'capitalize' }}>{entry.source}</span>
        </p>
        <Link to={readUrl} className="hc-continue-btn">
          <BookOpen size={14} aria-hidden="true" />
          Lanjutkan
        </Link>
      </div>

      <button
        type="button"
        className="hc-remove-btn"
        onClick={onRemove}
        aria-label={`Hapus ${entry.title} dari riwayat`}
        title="Hapus dari riwayat"
      >
        <X size={14} aria-hidden="true" />
      </button>
    </div>
  );
}

export function HistoryPage() {
  const { history, updateHistoryCover, removeHistory, clearHistory } = useApp();
  const backfilledRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    const missing = history.filter((h) => !h.cover).slice(0, 12);
    if (!missing.length) return;
    const controller = new AbortController();

    missing.forEach((entry) => {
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
  }, [history, updateHistoryCover]);

  return (
    <div className="container" style={{ paddingBlock: 'var(--space-6)' }}>
      <div className="hp-header">
        <div>
          <h1 className="font-display hp-title">Riwayat Baca</h1>
          <p className="hp-subtitle">
            {history.length > 0 ? `${history.length} manga tercatat` : 'Belum ada riwayat'}
          </p>
        </div>
        {history.length > 0 && (
          <button
            type="button"
            className="hp-clear-btn"
            onClick={() => {
              if (confirm('Hapus semua riwayat baca?')) clearHistory();
            }}
          >
            <Trash2 size={14} aria-hidden="true" />
            Hapus Semua
          </button>
        )}
      </div>

      {history.length === 0 ? (
        <div className="hp-empty">
          <BookOpen size={40} color="var(--text-muted)" aria-hidden="true" />
          <p>Riwayat bacaan akan muncul di sini.</p>
          <Link to="/" className="hp-browse-btn">Mulai Membaca</Link>
        </div>
      ) : (
        <div className="hp-list">
          {history.map((entry) => (
            <HistoryCard
              key={`${entry.source}-${entry.slug}`}
              entry={entry}
              onRemove={() => removeHistory(entry.source, entry.slug)}
            />
          ))}
        </div>
      )}
    </div>
  );
}
