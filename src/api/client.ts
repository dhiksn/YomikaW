import type {
  ApiResponse,
  ChapterItem,
  ChapterPagesData,
  GenreItem,
  MangaDetail,
  MangaItem,
  PaginationInfo,
  SearchResult,
  SoftkomikCategory,
  SourceInfo,
  TypeItem,
} from './types';

export const API_BASE_URL = 'https://manga.dhiksn.my.id';

export const SLOW_CHAPTER_SOURCES = new Set(['cgbum', 'yurilab']);

export const MULTI_CDN_CONFIG: Record<
  string,
  { param: 'cdn' | 'server'; label: string; defaults: string[] }
> = {
  softkomik: { param: 'cdn', label: 'CDN', defaults: ['cdn1', 'cdn2', 'cdn3'] },
  shinigami: { param: 'server', label: 'Server', defaults: ['1', '2', '3', '4'] },
  komiku: { param: 'server', label: 'Server', defaults: ['origin', 's1', 's2'] },
};

export class ApiRequestError extends Error {
  code: string;
  status: number;
  source?: string;

  constructor(message: string, code = 'UNKNOWN_ERROR', status = 500, source?: string) {
    super(message);
    this.name = 'ApiRequestError';
    this.code = code;
    this.status = status;
    this.source = source;
  }
}

export function getProxyImageUrl(rawUrl?: string, referer?: string): string {
  if (!rawUrl) return '';
  if (rawUrl.startsWith('/api/proxy/image')) {
    return `${API_BASE_URL}${rawUrl}`;
  }
  if (rawUrl.startsWith(`${API_BASE_URL}/api/proxy/image`)) {
    return rawUrl;
  }
  if (rawUrl.startsWith('data:')) {
    return rawUrl;
  }
  const params = new URLSearchParams({ url: rawUrl });
  if (referer) {
    params.set('referer', referer);
  }
  return `${API_BASE_URL}/api/proxy/image?${params.toString()}`;
}

export function getPageImageCandidates(page: {
  url?: string;
  proxyUrl?: string;
  directUrl?: string;
}): { primary: string; fallback: string } {
  const proxy =
    (page.proxyUrl ? getProxyImageUrl(page.proxyUrl) : '') ||
    (page.url ? getProxyImageUrl(page.url) : '');
  const direct = page.directUrl || '';
  return {
    primary: proxy || direct,
    fallback: proxy && direct && proxy !== direct ? direct : '',
  };
}

export function getCoverImageCandidates(cover?: string): { primary: string; fallback: string } {
  if (!cover) return { primary: '', fallback: '' };
  // Load cover posters directly from CDN first (with no-referrer) for speed,
  // and fall back to the API image proxy if the CDN blocks direct requests.
  const proxy = getProxyImageUrl(cover);
  return {
    primary: cover,
    fallback: proxy && proxy !== cover ? proxy : '',
  };
}

export function extractChapterSegment(mangaSlug: string, chapter: ChapterItem): string {
  if (chapter.endpoint) {
    const marker = `/chapter/${mangaSlug}/`;
    const idx = chapter.endpoint.indexOf(marker);
    if (idx !== -1) {
      return decodeURIComponent(chapter.endpoint.slice(idx + marker.length));
    }
  }
  if (chapter.slug.startsWith(`${mangaSlug}/`)) {
    return chapter.slug.slice(mangaSlug.length + 1);
  }
  return chapter.slug;
}

async function requestJson<T>(
  path: string,
  options: { signal?: AbortSignal; timeoutMs?: number } = {},
): Promise<ApiResponse<T>> {
  const controller = new AbortController();
  const timeoutMs = options.timeoutMs ?? 30000;
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);

  const onExternalAbort = () => controller.abort();
  options.signal?.addEventListener('abort', onExternalAbort, { once: true });

  try {
    const url = path.startsWith('http') ? path : `${API_BASE_URL}${path}`;
    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        Accept: 'application/json',
      },
    });

    let payload: ApiResponse<T> | null = null;
    try {
      payload = (await res.json()) as ApiResponse<T>;
    } catch {
      payload = null;
    }

    if (!res.ok) {
      const code =
        payload?.error?.code ||
        (res.status === 404
          ? 'NOT_FOUND'
          : res.status === 429
            ? 'TOO_MANY_REQUESTS'
            : res.status >= 500
              ? 'UPSTREAM_ERROR'
              : 'HTTP_ERROR');
      const message =
        payload?.error?.message ||
        (res.status === 404
          ? 'Data tidak ditemukan pada sumber ini.'
          : res.status === 429
            ? 'Terlalu banyak permintaan. Coba lagi sebentar.'
            : `Gagal memuat data (HTTP ${res.status}).`);
      throw new ApiRequestError(message, code, res.status, payload?.source);
    }

    if (!payload) {
      throw new ApiRequestError('Respons server tidak valid.', 'INVALID_RESPONSE', res.status);
    }

    if (payload.success === false && payload.error) {
      throw new ApiRequestError(
        payload.error.message || 'Terjadi kesalahan pada server sumber.',
        payload.error.code || 'UPSTREAM_ERROR',
        res.status,
        payload.source,
      );
    }

    return payload;
  } catch (err) {
    if (err instanceof ApiRequestError) throw err;
    if (err instanceof DOMException && err.name === 'AbortError') {
      if (options.signal?.aborted) {
        throw err;
      }
      throw new ApiRequestError(
        'Permintaan melebihi batas waktu (timeout). Sumber mungkin sedang lambat.',
        'UPSTREAM_TIMEOUT',
        504,
      );
    }
    throw new ApiRequestError(
      'Tidak dapat terhubung ke server API. Periksa koneksi internet Anda.',
      'NETWORK_ERROR',
      0,
    );
  } finally {
    window.clearTimeout(timer);
    options.signal?.removeEventListener('abort', onExternalAbort);
  }
}

export async function fetchSources(signal?: AbortSignal): Promise<SourceInfo[]> {
  const res = await requestJson<SourceInfo[]>('/api/sources', { signal, timeoutMs: 15000 });
  return Array.isArray(res.data) ? res.data : [];
}

export async function fetchListing(
  source: string,
  sort: string,
  params: { page?: number; category?: SoftkomikCategory } = {},
  signal?: AbortSignal,
): Promise<{ items: MangaItem[]; pagination?: PaginationInfo }> {
  const qs = new URLSearchParams();
  qs.set('page', String(params.page ?? 1));
  if (source === 'softkomik' && params.category) {
    qs.set('category', params.category);
  }
  const res = await requestJson<MangaItem[]>(
    `/api/sources/${encodeURIComponent(source)}/${encodeURIComponent(sort)}?${qs.toString()}`,
    { signal },
  );
  return {
    items: Array.isArray(res.data) ? res.data : [],
    pagination: res.pagination,
  };
}

export async function fetchListFilter(
  source: string,
  params: {
    page?: number;
    sort?: string;
    status?: string;
    type?: string;
    genre?: string;
    category?: SoftkomikCategory;
  },
  signal?: AbortSignal,
): Promise<{ items: MangaItem[]; pagination?: PaginationInfo }> {
  const qs = new URLSearchParams();
  qs.set('page', String(params.page ?? 1));
  if (params.sort) qs.set('sort', params.sort);
  if (params.status) qs.set('status', params.status);
  if (params.type) qs.set('type', params.type);
  if (params.genre) qs.set('genre', params.genre);
  if (source === 'softkomik' && params.category) {
    qs.set('category', params.category);
  }
  const res = await requestJson<MangaItem[]>(
    `/api/sources/${encodeURIComponent(source)}/list?${qs.toString()}`,
    { signal },
  );
  return {
    items: Array.isArray(res.data) ? res.data : [],
    pagination: res.pagination,
  };
}

export async function fetchSearch(
  source: string,
  query: string,
  page = 1,
  signal?: AbortSignal,
): Promise<SearchResult> {
  const qs = new URLSearchParams({ q: query, page: String(page) });
  const res = await requestJson<MangaItem[] | { message?: string }>(
    `/api/sources/${encodeURIComponent(source)}/search?${qs.toString()}`,
    { signal },
  );

  // success: false on search means "no results", not an error
  if (res.success === false) {
    const msg =
      !Array.isArray(res.data) && res.data?.message
        ? res.data.message
        : `Tidak ada hasil untuk "${query}"`;
    return { items: [], emptyMessage: msg };
  }

  return {
    items: Array.isArray(res.data) ? res.data : [],
    pagination: res.pagination,
  };
}

export async function fetchGenres(source: string, signal?: AbortSignal): Promise<GenreItem[]> {
  const res = await requestJson<GenreItem[]>(
    `/api/sources/${encodeURIComponent(source)}/genres`,
    { signal },
  );
  return Array.isArray(res.data) ? res.data : [];
}

export async function fetchTypes(source: string, signal?: AbortSignal): Promise<TypeItem[]> {
  const res = await requestJson<TypeItem[]>(
    `/api/sources/${encodeURIComponent(source)}/types`,
    { signal },
  );
  return Array.isArray(res.data) ? res.data : [];
}

export async function fetchMangaDetail(
  source: string,
  slug: string,
  signal?: AbortSignal,
): Promise<MangaDetail> {
  const res = await requestJson<MangaDetail>(
    `/api/sources/${encodeURIComponent(source)}/manga/${encodeURIComponent(slug)}`,
    { signal },
  );
  return res.data;
}

export async function fetchChapterPages(
  source: string,
  mangaSlug: string,
  chapterSlug: string,
  options: { cdn?: string; server?: string; signal?: AbortSignal } = {},
): Promise<ChapterPagesData> {
  const qs = new URLSearchParams();
  if (options.cdn) qs.set('cdn', options.cdn);
  if (options.server) qs.set('server', options.server);
  const queryStr = qs.toString() ? `?${qs.toString()}` : '';

  const timeoutMs = SLOW_CHAPTER_SOURCES.has(source) ? 75000 : 35000;
  const path = `/api/sources/${encodeURIComponent(source)}/chapter/${encodeURIComponent(mangaSlug)}/${encodeURIComponent(chapterSlug)}${queryStr}`;

  const res = await requestJson<ChapterPagesData>(path, {
    signal: options.signal,
    timeoutMs,
  });
  return res.data;
}
