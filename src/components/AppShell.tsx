import { ChevronDown, Compass, History, Home, Search } from 'lucide-react';
import React, { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useApp } from '../context/AppContext';
import { SourceIcon } from './SourceIcon';
import { SourcePicker } from './SourcePicker';
import './AppShell.css';

export function AppShell({ children }: { children: React.ReactNode }) {
  const { activeSource, activeSourceId, sourcesLoading, setSourcePickerOpen } = useApp();
  const [searchTerm, setSearchTerm] = useState('');
  const navigate = useNavigate();

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchTerm.trim();
    if (q) {
      navigate(`/search?q=${encodeURIComponent(q)}`);
    } else {
      navigate('/search');
    }
  };

  return (
    <div className="app-shell">
      <header className="app-header">
        <div className="container app-header-inner">
          <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-6)' }}>
            <Link to="/" className="app-brand" aria-label="Yomika Beranda">
              <span className="app-hanko" aria-hidden="true" />
              <span>YOMIKA</span>
            </Link>

            <nav className="app-nav" aria-label="Navigasi utama">
              <NavLink
                to="/"
                end
                className={({ isActive }) => `app-nav-link ${isActive ? 'is-active' : ''}`}
              >
                <Home size={16} aria-hidden="true" />
                Beranda
              </NavLink>
              <NavLink
                to="/explore"
                className={({ isActive }) => `app-nav-link ${isActive ? 'is-active' : ''}`}
              >
                <Compass size={16} aria-hidden="true" />
                Jelajah
              </NavLink>
              <NavLink
                to="/history"
                className={({ isActive }) => `app-nav-link ${isActive ? 'is-active' : ''}`}
              >
                <History size={16} aria-hidden="true" />
                Riwayat
              </NavLink>
            </nav>
          </div>

          <div className="app-header-actions">
            <form className="app-search-form" onSubmit={handleSearchSubmit} role="search">
              <Search size={15} color="var(--text-muted)" aria-hidden="true" />
              <input
                type="search"
                className="app-search-input"
                placeholder="Cari judul manga..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                aria-label="Cari judul manga"
              />
            </form>

            <button
              type="button"
              className="app-source-btn"
              onClick={() => setSourcePickerOpen(true)}
              aria-label="Ganti sumber manga"
            >
              {activeSource ? (
                <>
                  <SourceIcon name={activeSource.name} icon={activeSource.icon} size={20} />
                  <span className="app-source-name">{activeSource.name}</span>
                </>
              ) : (
                <span className="app-source-name">
                  {sourcesLoading ? 'Memuat...' : activeSourceId}
                </span>
              )}
              <ChevronDown size={15} color="var(--text-muted)" aria-hidden="true" />
            </button>
          </div>
        </div>
      </header>

      <main className="app-main">{children}</main>

      <footer className="app-footer">
        <div className="container app-footer-inner">
          <span>Yomika — Pembaca Manga, Manhwa &amp; Manhua</span>
          <span className="font-mono">API: manga.dhiksn.my.id</span>
        </div>
      </footer>

      <nav className="app-bottom-nav" aria-label="Navigasi mobile">
        <NavLink
          to="/"
          end
          className={({ isActive }) => `app-bottom-item ${isActive ? 'is-active' : ''}`}
        >
          <Home size={20} aria-hidden="true" />
          <span>Beranda</span>
        </NavLink>
        <NavLink
          to="/explore"
          className={({ isActive }) => `app-bottom-item ${isActive ? 'is-active' : ''}`}
        >
          <Compass size={20} aria-hidden="true" />
          <span>Jelajah</span>
        </NavLink>
        <NavLink
          to="/search"
          className={({ isActive }) => `app-bottom-item ${isActive ? 'is-active' : ''}`}
        >
          <Search size={20} aria-hidden="true" />
          <span>Cari</span>
        </NavLink>
        <NavLink
          to="/history"
          className={({ isActive }) => `app-bottom-item ${isActive ? 'is-active' : ''}`}
        >
          <History size={20} aria-hidden="true" />
          <span>Riwayat</span>
        </NavLink>
      </nav>

      <SourcePicker />
    </div>
  );
}
