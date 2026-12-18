import { Link } from 'react-router-dom';
import { formatDistanceToNow } from 'date-fns';
import type { ActivityEventItem } from '../../types/dashboard.types';

interface ActivityFeedProps {
  items: ActivityEventItem[];
}

export function ActivityFeed({ items }: ActivityFeedProps) {
  return (
    <section aria-labelledby="recent-activity-heading" className="card">
      <div className="border-b border-[var(--ov-border)] px-5 py-3.5">
        <h2 id="recent-activity-heading" className="text-base font-semibold text-[var(--ov-navy)]">
          Recent Activity
        </h2>
        <p className="text-xs text-[var(--ov-text-muted)]">
          Analysis events, application updates, task changes, and submissions
        </p>
      </div>

      {items.length === 0 ? (
        <div className="p-5 text-sm text-[var(--ov-text-muted)]">
          No recent activity recorded yet.
        </div>
      ) : (
        <ul className="divide-y divide-[var(--ov-border)]">
          {items.map((item) => (
            <li key={item.id} className="flex items-start justify-between gap-3 px-5 py-3 hover:bg-[var(--ov-bg)] transition-colors">
              <div className="min-w-0">
                <p className="text-xs font-medium text-[var(--ov-text-muted)]">{item.category}</p>
                {item.href ? (
                  <Link to={item.href} className="block truncate text-sm text-[var(--ov-navy)]">
                    {item.message}
                  </Link>
                ) : (
                  <p className="truncate text-sm text-[var(--ov-navy)]">{item.message}</p>
                )}
              </div>
              <span className="shrink-0 text-xs text-[var(--ov-text-muted)]">
                {formatDistanceToNow(new Date(item.timestamp), { addSuffix: true })}
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
