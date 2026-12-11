import { Check, Search, X } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useApp } from '../context/AppContext';
import { SourceIcon } from './SourceIcon';
import './SourcePicker.css';

export function SourcePicker() {
  const {
    sources,
    activeSourceId,
    setActiveSourceId,
    sourcePickerOpen,
    setSourcePickerOpen,
  } = useApp();

  const [query, setQuery] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!sourcePickerOpen) {
      setQuery('');
      return;
    }
    const timer = window.setTimeout(() => inputRef.current?.focus(), 40);
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setSourcePickerOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [sourcePickerOpen, setSourcePickerOpen]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return sources;
    return sources.filter(
      (s) => s.name.toLowerCase().includes(q) || s.id.toLowerCase().includes(q),
    );
  }, [sources, query]);

  if (!sourcePickerOpen) return null;

  return (
    <div
      className="sp-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="source-picker-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) setSourcePickerOpen(false);
      }}
    >
      <div className="sp-dialog">
        <div className="sp-header">
          <div className="sp-title-group">
            <h2 id="source-picker-title" className="sp-title">
              Pilih Sumber Manga
            </h2>
            <span className="sp-count">{sources.length} sumber</span>
          </div>
          <button
            type="button"
            className="sp-close"
            onClick={() => setSourcePickerOpen(false)}
            aria-label="Tutup pemilih sumber"
          >
            <X size={20} aria-hidden="true" />
          </button>
        </div>

        <div className="sp-search-wrap">
          <div className="sp-search-box">
            <Search size={16} color="var(--text-muted)" aria-hidden="true" />
            <input
              ref={inputRef}
              type="search"
              className="sp-search-input"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Cari sumber (contoh: komiku, shinigami, softkomik)..."
              aria-label="Cari sumber manga"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                aria-label="Hapus pencarian sumber"
                style={{ color: 'var(--text-muted)', display: 'flex', padding: 4 }}
              >
                <X size={14} aria-hidden="true" />
              </button>
            )}
          </div>
        </div>

        <div className="sp-body">
          {filtered.length === 0 ? (
            <div className="sp-empty">
              Tidak ada sumber yang cocok dengan &ldquo;{query}&rdquo;.
            </div>
          ) : (
            <div className="sp-grid">
              {filtered.map((source) => {
                const isActive = source.id === activeSourceId;
                return (
                  <button
                    key={source.id}
                    type="button"
                    className={`sp-item ${isActive ? 'is-active' : ''}`}
                    onClick={() => {
                      setActiveSourceId(source.id);
                      setSourcePickerOpen(false);
                    }}
                  >
                    <SourceIcon name={source.name} icon={source.icon} size={28} />
                    <span className="sp-item-info">
                      <span className="sp-item-name">{source.name}</span>
                      <span className="sp-item-meta">
                        {source.sorts.length} opsi urut
                      </span>
                    </span>
                    {isActive && <Check size={16} className="sp-check" aria-hidden="true" />}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
