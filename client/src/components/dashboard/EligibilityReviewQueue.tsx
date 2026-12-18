import { Link } from 'react-router-dom';
import type { EligibilityReviewItem } from '../../types/dashboard.types';

interface EligibilityReviewQueueProps {
  items: EligibilityReviewItem[];
  showDemo: boolean;
  onToggleDemo: () => void;
}

export function EligibilityReviewQueue({
  items,
  showDemo,
  onToggleDemo,
}: EligibilityReviewQueueProps) {
  return (
    <section aria-labelledby="review-queue-heading" className="card flex flex-col">
      <div className="flex items-center justify-between gap-2 border-b border-[var(--ov-border)] px-5 py-3.5">
        <div>
          <div className="flex items-center gap-2">
            <h2 id="review-queue-heading" className="text-base font-semibold text-[var(--ov-navy)]">
              Eligibility Review Queue
            </h2>
            {showDemo && (
              <span className="border border-[var(--ov-border-strong)] px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-[var(--ov-text-muted)]">
                DEMO
              </span>
            )}
          </div>
          <p className="text-xs text-[var(--ov-text-muted)]">
            Conditional opportunities require explicit review before active tracking.
          </p>
        </div>

        <button
          type="button"
          onClick={onToggleDemo}
          className="text-xs font-medium text-[var(--ov-primary)] hover:underline shrink-0"
        >
          {showDemo ? 'Hide demo' : 'Preview demo'}
        </button>
      </div>

      {!showDemo || items.length === 0 ? (
        <div className="p-5 space-y-2">
          <p className="text-sm text-[var(--ov-text-muted)]">
            No conditional reviews awaiting approval.
          </p>
          <Link to="/analyze" className="inline-block text-xs font-medium text-[var(--ov-primary)]">
            Evaluate an opportunity →
          </Link>
        </div>
      ) : (
        <ul className="divide-y divide-[var(--ov-border)]">
          {items.map((item) => (
            <li key={item.id} className="px-5 py-3.5 space-y-1.5">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-sm font-medium text-[var(--ov-navy)]">{item.opportunityTitle}</p>
                  <p className="text-xs text-[var(--ov-text-muted)]">
                    {item.institution} · <span className="text-[var(--ov-warning)] font-medium">{item.verdict}</span>
                  </p>
                </div>
                <Link
                  to="/analyze"
                  className="inline-flex min-h-[34px] shrink-0 items-center rounded border border-[var(--ov-border)] px-2.5 py-1 text-xs font-medium text-[var(--ov-primary)] hover:bg-[var(--ov-bg)] hover:no-underline"
                >
                  Review
                </Link>
              </div>
              <p className="text-xs text-[var(--ov-text)]">
                Missing evidence: {item.missingEvidence.join('; ')}
              </p>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
