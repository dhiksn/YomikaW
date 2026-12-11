import type { SortOption } from '../api/types';

interface SortTabsProps {
  sorts: SortOption[];
  activeSort: string;
  onChange: (sortId: string) => void;
}

export function SortTabs({ sorts, activeSort, onChange }: SortTabsProps) {
  if (!sorts.length) return null;

  return (
    <div
      role="tablist"
      aria-label="Urutkan daftar manga"
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: 'var(--space-2)',
        overflowX: 'auto',
        paddingBottom: 'var(--space-1)',
        scrollbarWidth: 'none',
      }}
    >
      {sorts.map((sort) => {
        const isActive = sort.id === activeSort;
        return (
          <button
            key={sort.id}
            role="tab"
            type="button"
            aria-selected={isActive}
            onClick={() => onChange(sort.id)}
            style={{
              minHeight: 40,
              padding: '0 var(--space-4)',
              borderRadius: 'var(--radius-full)',
              fontSize: 'var(--text-sm)',
              fontWeight: isActive ? 600 : 500,
              whiteSpace: 'nowrap',
              flexShrink: 0,
              background: isActive ? 'var(--accent-primary)' : 'var(--bg-surface)',
              color: isActive ? 'var(--text-on-accent)' : 'var(--text-secondary)',
              border: `1px solid ${isActive ? 'var(--accent-primary)' : 'var(--border-subtle)'}`,
              transition:
                'background var(--duration-fast) var(--ease-standard), color var(--duration-fast) var(--ease-standard), border-color var(--duration-fast) var(--ease-standard)',
            }}
          >
            {sort.name}
          </button>
        );
      })}
    </div>
  );
}
