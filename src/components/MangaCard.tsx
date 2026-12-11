import { Star } from 'lucide-react';
import { Link } from 'react-router-dom';
import { getCoverImageCandidates } from '../api/client';
import type { MangaItem } from '../api/types';
import { useApp } from '../context/AppContext';
import { SmartImage } from './SmartImage';
import './MangaCard.css';

interface MangaCardProps {
  manga: MangaItem;
  sourceId: string;
  priority?: boolean;
}

function formatChapterLabel(ch?: string): string {
  if (!ch) return '';
  const trimmed = String(ch).trim();
  if (/^ch/i.test(trimmed)) return trimmed;
  return `Ch. ${trimmed}`;
}

export function MangaCard({ manga, sourceId, priority = false }: MangaCardProps) {
  const { nsfwConfirmed, softkomikCategory } = useApp();
  const { primary, fallback } = getCoverImageCandidates(manga.cover);

  const ratingNum =
    manga.rating !== null && manga.rating !== undefined && manga.rating !== ''
      ? Number(manga.rating)
      : NaN;
  const hasRating = !Number.isNaN(ratingNum) && ratingNum > 0;

  const isNsfwItem =
    manga.isNsfw ||
    manga.category === 'nsfw' ||
    manga.category === 'sensitive' ||
    (sourceId === 'softkomik' && (softkomikCategory === 'nsfw' || softkomikCategory === 'sensitive'));
  const shouldBlur = Boolean(isNsfwItem && !nsfwConfirmed);

  const chapterText = formatChapterLabel(manga.latestChapter);

  return (
    <Link
      to={`/manga/${encodeURIComponent(sourceId)}/${encodeURIComponent(manga.slug)}`}
      className="mc-card"
    >
      <div className="mc-cover-wrap">
        <SmartImage
          primarySrc={primary}
          fallbackSrc={fallback}
          alt={`Sampul ${manga.title}`}
          className={`mc-cover-img ${shouldBlur ? 'is-blurred' : ''}`}
          loading={priority ? 'eager' : 'lazy'}
          fetchPriority={priority ? 'high' : 'auto'}
          referrerPolicy="no-referrer"
        />
        <div className="mc-gradient" aria-hidden="true" />

        <div className="mc-badges-top">
          {manga.type ? <span className="mc-type-badge">{manga.type}</span> : <span />}
          {hasRating && (
            <span className="mc-rating-badge" aria-label={`Rating ${ratingNum.toFixed(1)}`}>
              <Star size={10} fill="currentColor" aria-hidden="true" />
              {ratingNum.toFixed(1)}
            </span>
          )}
        </div>

        {chapterText && <span className="mc-chapter-pill">{chapterText}</span>}

        {shouldBlur && (
          <div className="mc-nsfw-lock">
            <span>18+</span>
          </div>
        )}
      </div>

      <div className="mc-meta">
        <h3 className="mc-title">{manga.title}</h3>
        {(manga.updatedAt || manga.status) && (
          <div className="mc-sub">
            {manga.updatedAt && <span>{manga.updatedAt}</span>}
            {manga.updatedAt && manga.status && <span aria-hidden="true">·</span>}
            {manga.status && (
              <span style={{ textTransform: 'capitalize' }}>{manga.status}</span>
            )}
          </div>
        )}
      </div>
    </Link>
  );
}
