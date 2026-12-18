import { ChevronLeft, ChevronRight } from 'lucide-react';

interface PaginationProps {
  page: number;
  totalPages: number;
  onPageChange: (page: number) => void;
  total: number;
  limit: number;
  onLimitChange?: (limit: number) => void;
}

const LIMIT_OPTIONS = [20, 50, 100];

export function Pagination({ page, totalPages, onPageChange, total, limit, onLimitChange }: PaginationProps) {
  if (totalPages <= 1 && total <= Math.min(...LIMIT_OPTIONS)) return null;

  const from = (page - 1) * limit + 1;
  const to = Math.min(page * limit, total);

  const pages: (number | '...')[] = [];
  if (totalPages <= 7) {
    for (let i = 1; i <= totalPages; i++) pages.push(i);
  } else {
    pages.push(1);
    if (page > 3) pages.push('...');
    for (let i = Math.max(2, page - 1); i <= Math.min(totalPages - 1, page + 1); i++) {
      pages.push(i);
    }
    if (page < totalPages - 2) pages.push('...');
    pages.push(totalPages);
  }

  const btn = (isActive: boolean, disabled: boolean) =>
    `inline-flex items-center justify-center min-h-[36px] min-w-[36px] rounded px-2 text-sm font-medium transition-colors ${
      disabled
        ? 'text-[var(--ov-text-dim)] cursor-not-allowed'
        : isActive
          ? 'bg-[var(--ov-primary)] text-white'
          : 'text-[var(--ov-text)] hover:bg-[var(--ov-bg)]'
    }`;

  return (
    <nav aria-label="Pagination" className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--ov-border)] pt-4 mt-4">
      <div className="flex items-center gap-3">
        <p className="text-sm text-[var(--ov-text-muted)]">
          Showing <span className="font-medium text-[var(--ov-navy)] font-mono tabular-nums">{from}–{to}</span> of{' '}
          <span className="font-medium text-[var(--ov-navy)] font-mono tabular-nums">{total}</span>
        </p>

        {onLimitChange && (
          <div className="flex items-center gap-1.5">
            <span className="text-xs text-[var(--ov-text-muted)]">Rows:</span>
            <div className="flex items-center gap-0.5">
              {LIMIT_OPTIONS.map((l) => (
                <button
                  key={l}
                  type="button"
                  onClick={() => onLimitChange(l)}
                  aria-pressed={limit === l}
                  className={`inline-flex items-center justify-center min-h-[32px] min-w-[2rem] rounded px-2 text-xs font-medium transition-colors ${
                    limit === l
                      ? 'bg-[var(--ov-primary-soft)] text-[var(--ov-primary)] font-semibold'
                      : 'text-[var(--ov-text-muted)] hover:bg-[var(--ov-bg)] hover:text-[var(--ov-navy)]'
                  }`}
                >
                  {l}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {totalPages > 1 && (
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => onPageChange(page - 1)}
            disabled={page === 1}
            aria-label="Previous page"
            className={btn(false, page === 1)}
          >
            <ChevronLeft className="h-4 w-4" aria-hidden="true" />
          </button>

          {pages.map((p, i) =>
            p === '...' ? (
              <span key={`ellipsis-${i}`} className="px-1 text-sm text-[var(--ov-text-muted)]">…</span>
            ) : (
              <button
                key={p}
                type="button"
                onClick={() => onPageChange(p as number)}
                aria-current={p === page ? 'page' : undefined}
                className={btn(p === page, false)}
              >
                {p}
              </button>
            )
          )}

          <button
            type="button"
            onClick={() => onPageChange(page + 1)}
            disabled={page === totalPages}
            aria-label="Next page"
            className={btn(false, page === totalPages)}
          >
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      )}
    </nav>
  );
}
