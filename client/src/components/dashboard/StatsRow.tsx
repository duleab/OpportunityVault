import { Link } from 'react-router-dom';
import type { DashboardSummaryMetrics } from '../../types/dashboard.types';

interface MetricCardItem {
  label: string;
  value: number;
  detail: string;
  to: string;
  emphasis?: 'default' | 'primary' | 'teal' | 'warning';
}

const EMPHASIS_BORDER: Record<NonNullable<MetricCardItem['emphasis']>, string> = {
  default: 'border-[var(--ov-border)]',
  primary: 'border-t-2 border-t-[var(--ov-primary)] border-[var(--ov-border)]',
  teal:    'border-t-2 border-t-[var(--ov-teal)] border-[var(--ov-border)]',
  warning: 'border-t-2 border-t-[var(--ov-warning)] border-[var(--ov-border)]',
};

interface StatsRowProps {
  metrics: DashboardSummaryMetrics;
  demoTaskCount?: number;
  demoReviewCount?: number;
}

export function StatsRow({ metrics, demoTaskCount = 0, demoReviewCount = 0 }: StatsRowProps) {
  const cards: MetricCardItem[] = [
    {
      label: 'Active Applications',
      value: metrics.activeApplications,
      detail: 'Open & active pipeline',
      to: '/applications',
      emphasis: 'primary',
    },
    {
      label: 'Upcoming Deadlines',
      value: metrics.upcomingDeadlines,
      detail: 'Verified non-expired',
      to: '/calendar',
      emphasis: 'default',
    },
    {
      label: 'Pending Tasks',
      value: metrics.pendingTasks,
      detail: demoTaskCount > 0 ? `${demoTaskCount} in demo preview` : 'Incomplete preparation items',
      to: '/tasks',
      emphasis: 'default',
    },
    {
      label: 'Submitted Applications',
      value: metrics.submittedApplications,
      detail: 'Excludes drafts & saved',
      to: '/opportunities?status=APPLIED',
      emphasis: 'teal',
    },
    {
      label: 'Pending Eligibility Reviews',
      value: metrics.pendingEligibilityReviews,
      detail: demoReviewCount > 0 ? `${demoReviewCount} conditional (demo)` : 'Conditional cases to review',
      to: '/analyze',
      emphasis: 'warning',
    },
  ];

  return (
    <section aria-label="Summary metrics">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
        {cards.map((card) => (
          <Link
            key={card.label}
            to={card.to}
            className={`card card-hover block p-4 hover:no-underline ${EMPHASIS_BORDER[card.emphasis ?? 'default']}`}
          >
            <p className="label">{card.label}</p>
            <p className="mt-2 text-2xl font-bold text-[var(--ov-navy)] font-mono tabular-nums">
              {card.value}
            </p>
            <p className="mt-1 text-xs text-[var(--ov-text-muted)]">{card.detail}</p>
          </Link>
        ))}
      </div>
    </section>
  );
}
