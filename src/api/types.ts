export interface SortOption {
  id: string;
  name: string;
}

export interface SourceInfo {
  id: string;
  name: string;
  icon?: string;
  sorts: SortOption[];
}

export interface PaginationInfo {
  page: number;
  maxPage?: number | null;
  nextPage: number | null;
  prevPage: number | null;
}

export interface GenreItem {
  name: string;
  slug: string;
}

export interface TypeItem {
  name: string;
  slug: string;
}

export type SoftkomikCategory = 'all' | 'normal' | 'sensitive' | 'nsfw';

export interface MangaItem {
  title: string;
  slug: string;
  cover?: string;
  proxyCover?: string;
  type?: string;
  status?: string;
  latestChapter?: string;
  rating?: number | string | null;
  updatedAt?: string;
  genres?: Array<string | GenreItem>;
  category?: string;
  isNsfw?: boolean;
}

export interface ChapterItem {
  chapter?: string;
  slug: string;
  title: string;
  date?: string;
  endpoint?: string;
}

export interface SimilarMangaItem {
  title: string;
  slug: string;
  cover?: string;
  type?: string;
  status?: string;
  rating?: number | string | null;
}

export interface MangaDetail {
  title: string;
  altTitle?: string;
  cover?: string;
  synopsis?: string;
  author?: string;
  artist?: string;
  status?: string;
  type?: string;
  rating?: number | string | null;
  genres?: Array<string | GenreItem>;
  totalChapters?: number;
  chapters: ChapterItem[];
  similar?: SimilarMangaItem[];
}

export interface PageImage {
  page: number;
  url?: string;
  proxyUrl?: string;
  directUrl?: string;
}

export type CdnOrServerOption = string | { id: string; name?: string };

export interface ChapterPagesData {
  title: string;
  slug?: string;
  chapter?: string;
  totalPages?: number;
  pages: PageImage[];
  availableCdns?: CdnOrServerOption[];
  availableServers?: CdnOrServerOption[];
  cdn?: string;
  server?: string;
}

export interface ApiErrorPayload {
  code?: string;
  message?: string;
}

export interface ReadingHistoryEntry {
  source: string;
  slug: string;
  title: string;
  cover?: string;
  chapter: string;
  chapterTitle: string;
  readAt: number; // timestamp ms
  scrollRatio?: number; // 0..1 for vertical scroll
  pageIdx?: number; // 0-based index for single-page or vertical anchor
  pageOffsetRatio?: number; // 0..1 offset within pageIdx
  readMode?: 'rtl' | 'vertical' | 'ltr';
}

export interface ApiResponse<T> {
  success: boolean;
  author?: string;
  source?: string;
  query?: string;
  data: T;
  pagination?: PaginationInfo;
  error?: ApiErrorPayload;
}

export interface SearchResult {
  items: MangaItem[];
  pagination?: PaginationInfo;
  emptyMessage?: string;
}
