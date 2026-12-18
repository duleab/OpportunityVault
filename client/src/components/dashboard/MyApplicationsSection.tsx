import { Link } from 'react-router-dom';
import { format } from 'date-fns';
import type { NormalizedApplicationRow } from '../../types/dashboard.types';
import { EmptyState } from '../ui/StateFeedback';

interface MyApplicationsSectionProps {
  rows: NormalizedApplicationRow[];
}

function verdictClass(verdict: NormalizedApplicationRow['verdict']): string {
  if (verdict === 'Eligible') return 'text-[var(--ov-teal)] font-medium';
  if (verdict === 'Conditionally Eligible') return 'text-[var(--ov-warning)] font-medium';
  if (verdict === 'Not Eligible' || verdict === 'Expired') return 'text-[var(--ov-danger)] font-medium';
  return 'text-[var(--ov-text-muted)]';
}

function formatDaysRemaining(days: number | null): string {
  if (days === null) return '—';
  if (days < 0) return `Expired (${Math.abs(days)}d ago)`;
  if (days === 0) return 'Today';
  return `${days}d`;
}

export function MyApplicationsSection({ rows }: MyApplicationsSectionProps) {
  return (
    <section aria-labelledby="my-applications-heading" className="card">
      <div className="flex items-center justify-between border-b border-[var(--ov-border)] px-5 py-3.5">
        <div>
          <h2 id="my-applications-heading" className="text-base font-semibold text-[var(--ov-navy)]">
            My Applications
          </h2>
          <p className="text-xs text-[var(--ov-text-muted)]">
            Live account records. Eligibility reflects verified assessments or unverified status.
          </p>
        </div>
        <Link to="/opportunities" className="text-xs font-medium text-[var(--ov-primary)]">
          View all ({rows.length})
        </Link>
      </div>

      {rows.length === 0 ? (
        <div className="p-4">
          <EmptyState
            title="No saved applications yet"
            description="Analyze an official opportunity URL or add a record manually to start tracking."
            action={
              <Link
                to="/analyze"
                className="inline-flex min-h-[36px] items-center rounded-md bg-[var(--ov-primary)] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[var(--ov-primary-hover)] hover:no-underline"
              >
                Analyze opportunity
              </Link>
            }
          />
        </div>
      ) : (
        <>
          {/* Desktop table */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left text-sm border-collapse">
              <thead>
                <tr className="border-b border-[var(--ov-border)] bg-[var(--ov-bg)]">
                  <th scope="col" className="px-4 py-2.5 label">Opportunity</th>
                  <th scope="col" className="px-4 py-2.5 label">Institution & Country</th>
                  <th scope="col" className="px-4 py-2.5 label">Eligibility</th>
                  <th scope="col" className="px-4 py-2.5 label">Status</th>
                  <th scope="col" className="px-4 py-2.5 label">Funding</th>
                  <th scope="col" className="px-4 py-2.5 label">Deadline</th>
                  <th scope="col" className="px-4 py-2.5 label">Days Left</th>
                  <th scope="col" className="px-4 py-2.5 label">Next Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--ov-border)]">
                {rows.slice(0, 8).map((row) => (
                  <tr key={row.id} className="hover:bg-[var(--ov-bg)] transition-colors">
                    <td className="px-4 py-3 font-medium text-[var(--ov-navy)]">
                      <Link to={`/opportunities/${row.id}`} className="text-[var(--ov-navy)] hover:text-[var(--ov-primary)]">
                        {row.title}
                      </Link>
                    </td>
                    <td className="px-4 py-3 text-xs text-[var(--ov-text-muted)]">
                      <span className="block text-[var(--ov-text)]">{row.institution}</span>
                      <span>{row.country}</span>
                    </td>
                    <td className="px-4 py-3 text-xs">
                      <span className={verdictClass(row.verdict)}>{row.verdict}</span>
                      {!row.verdictVerified && (
                        <span className="block text-[11px] text-[var(--ov-text-dim)]">Estimate / unverified</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-xs font-medium text-[var(--ov-text)]">
                      {row.status.replace(/_/g, ' ')}
                    </td>
                    <td className="px-4 py-3 text-xs text-[var(--ov-text)]">{row.funding}</td>
                    <td className="px-4 py-3 text-xs font-mono text-[var(--ov-text)]">
                      {row.deadline ? format(new Date(row.deadline), 'dd MMM yyyy') : 'Not stated'}
                      <span className="block text-[11px] font-sans text-[var(--ov-text-dim)]">
                        {row.sourceTimeZone ?? 'Timezone unverified'}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-xs font-mono tabular-nums text-[var(--ov-navy)]">
                      {formatDaysRemaining(row.daysRemaining)}
                    </td>
                    <td className="px-4 py-3 text-xs text-[var(--ov-text-muted)] max-w-[180px]">
                      {row.nextAction}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Mobile compact list */}
          <ul className="divide-y divide-[var(--ov-border)] md:hidden">
            {rows.slice(0, 8).map((row) => (
              <li key={row.id} className="p-4 space-y-1.5">
                <div className="flex items-start justify-between gap-2">
                  <Link to={`/opportunities/${row.id}`} className="text-sm font-semibold text-[var(--ov-navy)]">
                    {row.title}
                  </Link>
                  <span className="text-xs font-mono tabular-nums text-[var(--ov-text-muted)] shrink-0">
                    {formatDaysRemaining(row.daysRemaining)}
                  </span>
                </div>
                <p className="text-xs text-[var(--ov-text-muted)]">
                  {row.institution} · {row.country}
                </p>
                <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs">
                  <span className={verdictClass(row.verdict)}>{row.verdict}</span>
                  <span className="text-[var(--ov-text)]">{row.status.replace(/_/g, ' ')}</span>
                  <span className="text-[var(--ov-text-muted)]">
                    {row.deadline ? format(new Date(row.deadline), 'dd MMM yyyy') : 'No deadline'}
                  </span>
                </div>
                <p className="text-xs text-[var(--ov-text-muted)]">Next: {row.nextAction}</p>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}
