import { BrowserRouter, Link, Route, Routes } from 'react-router-dom';
import { AppShell } from './components/AppShell';
import { EmptyState } from './components/EmptyState';
import { AppProvider } from './context/AppContext';
import { ExplorePage } from './pages/ExplorePage';
import { HistoryPage } from './pages/HistoryPage';
import { HomePage } from './pages/HomePage';
import { MangaDetailPage } from './pages/MangaDetailPage';
import { ReaderPage } from './pages/ReaderPage';
import { SearchPage } from './pages/SearchPage';

export function App() {
  return (
    <AppProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/read/:source/:slug/:chapter" element={<ReaderPage />} />

          <Route
            path="/"
            element={
              <AppShell>
                <HomePage />
              </AppShell>
            }
          />
          <Route
            path="/explore"
            element={
              <AppShell>
                <ExplorePage />
              </AppShell>
            }
          />
          <Route
            path="/history"
            element={
              <AppShell>
                <HistoryPage />
              </AppShell>
            }
          />
          <Route
            path="/search"
            element={
              <AppShell>
                <SearchPage />
              </AppShell>
            }
          />
          <Route
            path="/manga/:source/:slug"
            element={
              <AppShell>
                <MangaDetailPage />
              </AppShell>
            }
          />
          <Route
            path="*"
            element={
              <AppShell>
                <div className="container" style={{ paddingBlock: 'var(--space-10)' }}>
                  <EmptyState
                    title="Halaman Tidak Ditemukan"
                    description="Tautan yang Anda buka tidak tersedia."
                    action={
                      <Link
                        to="/"
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          minHeight: 44,
                          padding: '0 var(--space-5)',
                          borderRadius: 'var(--radius-md)',
                          background: 'var(--accent-primary)',
                          color: 'var(--text-on-accent)',
                          fontWeight: 600,
                          fontSize: 'var(--text-sm)',
                        }}
                      >
                        Kembali ke Beranda
                      </Link>
                    }
                  />
                </div>
              </AppShell>
            }
          />
        </Routes>
      </BrowserRouter>
    </AppProvider>
  );
}

export default App;
