import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { ApiRequestError, fetchSources } from '../api/client';
import type { ReadingHistoryEntry, SoftkomikCategory, SourceInfo } from '../api/types';

const MAX_HISTORY = 100;

interface AppContextValue {
  sources: SourceInfo[];
  sourcesLoading: boolean;
  sourcesError: ApiRequestError | null;
  reloadSources: () => void;
  activeSourceId: string;
  activeSource: SourceInfo | null;
  setActiveSourceId: (id: string) => void;
  softkomikCategory: SoftkomikCategory;
  setSoftkomikCategory: (cat: SoftkomikCategory) => void;
  nsfwConfirmed: boolean;
  confirmNsfw: () => void;
  sourcePickerOpen: boolean;
  setSourcePickerOpen: (open: boolean) => void;
  history: ReadingHistoryEntry[];
  saveHistory: (entry: Omit<ReadingHistoryEntry, 'readAt'>) => void;
  updateHistoryProgress: (
    source: string,
    slug: string,
    chapter: string,
    progress: Pick<ReadingHistoryEntry, 'scrollRatio' | 'pageIdx' | 'pageOffsetRatio' | 'readMode'>,
  ) => void;
  updateHistoryCover: (source: string, slug: string, cover: string) => void;
  removeHistory: (source: string, slug: string) => void;
  clearHistory: () => void;
}

const AppContext = createContext<AppContextValue | null>(null);

const STORAGE_SOURCE_KEY = 'yomika.activeSource';
const STORAGE_CATEGORY_KEY = 'yomika.softkomikCategory';
const SESSION_NSFW_KEY = 'yomika.nsfwConfirmed';
const STORAGE_HISTORY_KEY = 'yomika.readingHistory';

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [sources, setSources] = useState<SourceInfo[]>([]);
  const [sourcesLoading, setSourcesLoading] = useState(true);
  const [sourcesError, setSourcesError] = useState<ApiRequestError | null>(null);
  const [sourcePickerOpen, setSourcePickerOpen] = useState(false);

  const [activeSourceId, setActiveSourceIdState] = useState<string>(() => {
    return localStorage.getItem(STORAGE_SOURCE_KEY) || 'komiku';
  });

  const [softkomikCategory, setSoftkomikCategoryState] = useState<SoftkomikCategory>(() => {
    const saved = localStorage.getItem(STORAGE_CATEGORY_KEY) as SoftkomikCategory | null;
    return saved && ['all', 'normal', 'sensitive', 'nsfw'].includes(saved) ? saved : 'normal';
  });

  const [nsfwConfirmed, setNsfwConfirmed] = useState<boolean>(() => {
    return sessionStorage.getItem(SESSION_NSFW_KEY) === 'true';
  });

  const [history, setHistory] = useState<ReadingHistoryEntry[]>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_HISTORY_KEY);
      return raw ? (JSON.parse(raw) as ReadingHistoryEntry[]) : [];
    } catch {
      return [];
    }
  });

  const loadSources = useCallback((signal?: AbortSignal) => {
    setSourcesLoading(true);
    setSourcesError(null);
    fetchSources(signal)
      .then((list) => {
        setSources(list);
        setActiveSourceIdState((prev) => {
          if (list.some((s) => s.id === prev)) return prev;
          const fallback = list.find((s) => s.id === 'komiku')?.id || list[0]?.id || 'komiku';
          localStorage.setItem(STORAGE_SOURCE_KEY, fallback);
          return fallback;
        });
      })
      .catch((err) => {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        setSourcesError(
          err instanceof ApiRequestError
            ? err
            : new ApiRequestError('Gagal memuat daftar sumber manga.', 'UNKNOWN_ERROR', 500),
        );
      })
      .finally(() => {
        if (!signal?.aborted) setSourcesLoading(false);
      });
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    loadSources(controller.signal);
    return () => controller.abort();
  }, [loadSources]);

  const setActiveSourceId = useCallback((id: string) => {
    setActiveSourceIdState(id);
    localStorage.setItem(STORAGE_SOURCE_KEY, id);
  }, []);

  const setSoftkomikCategory = useCallback((cat: SoftkomikCategory) => {
    setSoftkomikCategoryState(cat);
    localStorage.setItem(STORAGE_CATEGORY_KEY, cat);
  }, []);

  const confirmNsfw = useCallback(() => {
    setNsfwConfirmed(true);
    sessionStorage.setItem(SESSION_NSFW_KEY, 'true');
  }, []);

  const saveHistory = useCallback((entry: Omit<ReadingHistoryEntry, 'readAt'>) => {
    setHistory((prev) => {
      const existing = prev.find((h) => h.source === entry.source && h.slug === entry.slug);
      const sameChapter = existing && existing.chapter === entry.chapter;
      const filtered = prev.filter((h) => !(h.source === entry.source && h.slug === entry.slug));
      const merged: ReadingHistoryEntry = {
        ...entry,
        cover: entry.cover ?? existing?.cover,
        scrollRatio: entry.scrollRatio ?? (sameChapter ? existing?.scrollRatio : 0),
        pageIdx: entry.pageIdx ?? (sameChapter ? existing?.pageIdx : 0),
        readMode: entry.readMode ?? (sameChapter ? existing?.readMode : undefined),
        readAt: Date.now(),
      };
      const next = [merged, ...filtered].slice(0, MAX_HISTORY);
      localStorage.setItem(STORAGE_HISTORY_KEY, JSON.stringify(next));
      return next;
    });
  }, []);

  const updateHistoryProgress = useCallback(
    (
      source: string,
      slug: string,
      chapter: string,
      progress: Pick<ReadingHistoryEntry, 'scrollRatio' | 'pageIdx' | 'pageOffsetRatio' | 'readMode'>,
    ) => {
      setHistory((prev) => {
        const idx = prev.findIndex(
          (h) => h.source === source && h.slug === slug && h.chapter === chapter,
        );
        if (idx === -1) return prev;
        const next = [...prev];
        next[idx] = {
          ...next[idx],
          ...progress,
          readAt: Date.now(),
        };
        localStorage.setItem(STORAGE_HISTORY_KEY, JSON.stringify(next));
        return next;
      });
    },
    [],
  );

  const updateHistoryCover = useCallback((source: string, slug: string, cover: string) => {
    if (!cover) return;
    setHistory((prev) => {
      const idx = prev.findIndex((h) => h.source === source && h.slug === slug);
      if (idx === -1 || prev[idx].cover === cover) return prev;
      const next = [...prev];
      next[idx] = { ...next[idx], cover };
      localStorage.setItem(STORAGE_HISTORY_KEY, JSON.stringify(next));
      return next;
    });
  }, []);
  const removeHistory = useCallback((source: string, slug: string) => {
    setHistory((prev) => {
      const next = prev.filter((h) => !(h.source === source && h.slug === slug));
      localStorage.setItem(STORAGE_HISTORY_KEY, JSON.stringify(next));
      return next;
    });
  }, []);

  const clearHistory = useCallback(() => {
    setHistory([]);
    localStorage.removeItem(STORAGE_HISTORY_KEY);
  }, []);

  const activeSource = useMemo(() => {
    return sources.find((s) => s.id === activeSourceId) || null;
  }, [sources, activeSourceId]);

  const value = useMemo<AppContextValue>(
    () => ({
      sources,
      sourcesLoading,
      sourcesError,
      reloadSources: () => loadSources(),
      activeSourceId,
      activeSource,
      setActiveSourceId,
      softkomikCategory,
      setSoftkomikCategory,
      nsfwConfirmed,
      confirmNsfw,
      sourcePickerOpen,
      setSourcePickerOpen,
      history,
      saveHistory,
      updateHistoryProgress,
      updateHistoryCover,
      removeHistory,
      clearHistory,
    }),
    [
      sources,
      sourcesLoading,
      sourcesError,
      loadSources,
      activeSourceId,
      activeSource,
      setActiveSourceId,
      softkomikCategory,
      setSoftkomikCategory,
      nsfwConfirmed,
      confirmNsfw,
      sourcePickerOpen,
      history,
      saveHistory,
      updateHistoryProgress,
      updateHistoryCover,
      removeHistory,
      clearHistory,
    ],
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
