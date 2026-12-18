import { Link } from 'react-router-dom';
import { format } from 'date-fns';
import type { NormalizedApplicationRow } from '../../types/dashboard.types';

interface UpcomingDeadlinesProps {
  items: NormalizedApplicationRow[];
}

function urgencyInk(daysLeft: number | null): string {
  if (daysLeft === null) return 'text-[var(--ov-text-muted)]';
  if (daysLeft <= 3) return 'text-[var(--ov-danger)] font-semibold';
  if (daysLeft <= 10) return 'text-[var(--ov-warning)] font-semibold';
  return 'text-[var(--ov-navy)] font-medium';
}

export function UpcomingDeadlines({ items }: UpcomingDeadlinesProps) {
  return (
    <section aria-labelledby="upcoming-deadlines-heading" className="card flex flex-col">
      <div className="flex items-center justify-between border-b border-[var(--ov-border)] px-5 py-3.5">
        <div>
          <h2 id="upcoming-deadlines-heading" className="text-base font-semibold text-[var(--ov-navy)]">
            Upcoming Deadlines
          </h2>
          <p className="text-xs text-[var(--ov-text-muted)]">Excludes expired or submitted calls</p>
        </div>
        <Link to="/calendar" className="text-xs font-medium text-[var(--ov-primary)]">
          Calendar
        </Link>
      </div>

      {items.length === 0 ? (
        <div className="p-5 text-sm text-[var(--ov-text-muted)]">
          No upcoming non-expired deadlines.
        </div>
      ) : (
        <ul className="divide-y divide-[var(--ov-border)]">
          {items.slice(0, 6).map((item) => (
            <li key={item.id} className="px-5 py-3 hover:bg-[var(--ov-bg)] transition-colors">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <Link
                    to={`/opportunities/${item.id}`}
                    className="block truncate text-sm font-medium text-[var(--ov-navy)]"
                  >
                    {item.title}
                  </Link>
                  <p className="mt-0.5 text-xs text-[var(--ov-text-muted)]">
                    {item.deadline ? format(new Date(item.deadline), 'dd MMM yyyy') : '—'} ·{' '}
                    {item.sourceTimeZone ?? 'Official timezone unverified'}
                  </p>
                </div>
                <span className={`shrink-0 text-xs font-mono tabular-nums ${urgencyInk(item.daysRemaining)}`}>
                  {item.daysRemaining === 0 ? 'Today' : `${item.daysRemaining}d left`}
                </span>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
