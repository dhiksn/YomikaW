export function MangaGridSkeleton({ count = 12 }: { count?: number }) {
  return (
    <div className="manga-grid" aria-busy="true" aria-label="Memuat daftar manga">
      {Array.from({ length: count }).map((_, idx) => (
        <div key={idx} style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-2)' }}>
          <div className="skeleton-box" style={{ aspectRatio: '3 / 4', width: '100%', borderRadius: 'var(--radius-md)' }} />
          <div className="skeleton-box" style={{ height: 16, width: '88%' }} />
          <div className="skeleton-box" style={{ height: 12, width: '56%' }} />
        </div>
      ))}
    </div>
  );
}

export function MangaDetailSkeleton() {
  return (
    <div className="container" style={{ paddingBlock: 'var(--space-8)' }} aria-busy="true" aria-label="Memuat detail manga">
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
          gap: 'var(--space-8)',
          alignItems: 'start',
        }}
      >
        <div
          className="skeleton-box"
          style={{
            aspectRatio: '3 / 4',
            maxWidth: 280,
            width: '100%',
            borderRadius: 'var(--radius-lg)',
          }}
        />
        <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
          <div className="skeleton-box" style={{ height: 34, width: '75%' }} />
          <div className="skeleton-box" style={{ height: 18, width: '45%' }} />
          <div style={{ display: 'flex', gap: 'var(--space-2)' }}>
            <div className="skeleton-box" style={{ height: 28, width: 80, borderRadius: 'var(--radius-full)' }} />
            <div className="skeleton-box" style={{ height: 28, width: 80, borderRadius: 'var(--radius-full)' }} />
            <div className="skeleton-box" style={{ height: 28, width: 80, borderRadius: 'var(--radius-full)' }} />
          </div>
          <div className="skeleton-box" style={{ height: 96, width: '100%' }} />
          <div style={{ display: 'flex', gap: 'var(--space-3)' }}>
            <div className="skeleton-box" style={{ height: 46, width: 160, borderRadius: 'var(--radius-md)' }} />
            <div className="skeleton-box" style={{ height: 46, width: 160, borderRadius: 'var(--radius-md)' }} />
          </div>
        </div>
      </div>
    </div>
  );
}
