import { useState } from 'react';
import { ExternalLink } from 'lucide-react';
import type { AnalyzerResultData, CriterionOutcome } from '../../types/analyzer.types';
import { Button } from '../ui/Button';

interface AnalyzerResultProps {
  result: AnalyzerResultData;
  onReviewQueueAction?: (result: AnalyzerResultData) => void;
  onConfirmEligibleSave?: (result: AnalyzerResultData) => void;
}

function outcomeStyle(outcome: CriterionOutcome): string {
  if (outcome === 'Met') return 'text-[var(--ov-teal)] font-medium';
  if (outcome === 'Unmet') return 'text-[var(--ov-danger)] font-medium';
  return 'text-[var(--ov-warning)] font-medium';
}

function verdictHeadlineStyle(verdict: AnalyzerResultData['verdict']): string {
  if (verdict === 'Eligible') return 'text-[var(--ov-teal)]';
  if (verdict === 'Conditionally Eligible') return 'text-[var(--ov-warning)]';
  if (verdict === 'Not Eligible' || verdict === 'Expired') return 'text-[var(--ov-danger)]';
  return 'text-[var(--ov-navy)]';
}

export function AnalyzerResult({
  result,
  onReviewQueueAction,
  onConfirmEligibleSave,
}: AnalyzerResultProps) {
  const [conditionalApproved, setConditionalApproved] = useState(false);

  return (
    <div className="space-y-6">
      {result.isDemo && (
        <div
          role="note"
          className="rounded-md border border-[var(--ov-border-strong)] bg-[var(--ov-surface)] px-4 py-3 text-xs text-[var(--ov-navy)]"
        >
          <span className="font-semibold uppercase tracking-wide">DEMO</span> ·{' '}
          {result.demoNotice ??
            'Sample inspection output only. No official source verification or database write was performed.'}
        </div>
      )}

      {/* A & B. Eligibility Verdict + Research Fit + Verdict Gate */}
      <section aria-labelledby="verdict-heading" className="card p-5 space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between border-b border-[var(--ov-border)] pb-4">
          <div>
            <p className="label">A. Eligibility Verdict</p>
            <h2 id="verdict-heading" className={`mt-1 text-xl font-bold ${verdictHeadlineStyle(result.verdict)}`}>
              {result.verdict}
            </h2>
          </div>

          <div className="sm:text-right">
            <p className="label">B. Research Fit</p>
            <p className="mt-1 text-sm font-semibold text-[var(--ov-navy)]">{result.researchFit}</p>
            <p className="text-xs text-[var(--ov-text-muted)] max-w-sm">{result.researchFitRationale}</p>
          </div>
        </div>

        {/* Verdict-specific behavior */}
        {result.verdict === 'Eligible' && result.opportunity.isOpen && (
          <div className="space-y-3 rounded-md border border-[var(--ov-border)] bg-[var(--ov-bg)] p-4">
            <p className="text-sm font-semibold text-[var(--ov-navy)]">
              Eligible and open — Save confirmation & task preview
            </p>
            <p className="text-xs text-[var(--ov-text-muted)]">
              Backend persistence runs only after strict server validation. Previewed preparation tasks ({result.prioritizedActions.length}) will be linked upon confirmed save.
            </p>
            {result.prioritizedActions.length > 0 && (
              <ul className="list-disc pl-5 text-xs text-[var(--ov-text)] space-y-1">
                {result.prioritizedActions.map((t) => (
                  <li key={t.id}>
                    {t.title} {t.dueDate ? `(${t.dueDate} · ${t.dateType})` : ''}
                  </li>
                ))}
              </ul>
            )}
            <div className="pt-1">
              <Button
                size="sm"
                onClick={() => onConfirmEligibleSave?.(result)}
                disabled={result.isDemo}
                title={result.isDemo ? 'Disabled in DEMO preview' : undefined}
              >
                {result.isDemo ? 'Save disabled in DEMO preview' : 'Confirm Save & Create Tasks'}
              </Button>
            </div>
          </div>
        )}

        {result.verdict === 'Conditionally Eligible' && (
          <div className="space-y-3 rounded-md border border-[var(--ov-warning)]/40 bg-[var(--ov-bg)] p-4">
            <p className="text-sm font-semibold text-[var(--ov-navy)]">
              Conditional eligibility — Explicit approval required before pursuing
            </p>
            <p className="text-xs text-[var(--ov-text-muted)]">
              Missing evidence must be reviewed and explicitly approved before creating an active application or reminders.
            </p>
            <label className="flex items-start gap-2 text-xs text-[var(--ov-text)] cursor-pointer">
              <input
                type="checkbox"
                checked={conditionalApproved}
                onChange={(e) => setConditionalApproved(e.target.checked)}
                className="mt-0.5 rounded border-[var(--ov-border-strong)]"
              />
              <span>I acknowledge the missing evidence and approve queueing this conditional call for review.</span>
            </label>
            <div>
              <Button
                size="sm"
                variant="secondary"
                disabled={!conditionalApproved}
                onClick={() => onReviewQueueAction?.(result)}
              >
                Add to Review Queue
              </Button>
            </div>
          </div>
        )}

        {result.verdict === 'Not Eligible' && (
          <div role="alert" className="rounded-md border border-[var(--ov-danger)]/40 bg-[#FEF2F2] p-4">
            <p className="text-sm font-semibold text-[var(--ov-danger)]">
              Disqualifying rule identified — Active tracking stopped
            </p>
            <p className="mt-1 text-sm text-[var(--ov-text)]">
              {result.disqualifyingReason ?? 'Mandatory eligibility criteria failed.'}
            </p>
          </div>
        )}

        {result.verdict === 'Expired' && (
          <div className="rounded-md border border-[var(--ov-border)] bg-[var(--ov-bg)] p-4">
            <p className="text-sm font-semibold text-[var(--ov-danger)]">
              Expired / Historical Call — Excluded from active applications
            </p>
            <p className="mt-1 text-xs text-[var(--ov-text-muted)]">
              Official closing date:{' '}
              <span className="font-mono text-[var(--ov-navy)]">
                {result.opportunity.closedDate ?? result.opportunity.deadline ?? 'Unknown'}
              </span>
              . No active-application save action is available.
            </p>
          </div>
        )}

        {result.verdict === 'Unverified' && (
          <div className="rounded-md border border-[var(--ov-border)] bg-[var(--ov-bg)] p-4 space-y-1.5">
            <p className="text-sm font-semibold text-[var(--ov-navy)]">
              Unverified — Missing official evidence
            </p>
            <p className="text-xs text-[var(--ov-text-muted)]">
              Supply a direct official programme URL above so the backend can verify current rules. Missing evidence:
            </p>
            <ul className="list-disc pl-5 text-xs text-[var(--ov-text)] space-y-0.5">
              {(result.unverifiedMissingEvidence ?? result.missingRequirements).map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </div>
        )}
      </section>

      {/* C. Opportunity Information */}
      <section aria-labelledby="opp-info-heading" className="card p-5">
        <h3 id="opp-info-heading" className="text-sm font-semibold text-[var(--ov-navy)] border-b border-[var(--ov-border)] pb-2.5 mb-4">
          C. Opportunity Information
        </h3>
        <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 text-sm">
          <div>
            <dt className="label">Institution</dt>
            <dd className="mt-0.5 text-[var(--ov-text)]">{result.opportunity.institution}</dd>
          </div>
          <div>
            <dt className="label">Country</dt>
            <dd className="mt-0.5 text-[var(--ov-text)]">{result.opportunity.country}</dd>
          </div>
          <div>
            <dt className="label">Programme</dt>
            <dd className="mt-0.5 text-[var(--ov-text)]">{result.opportunity.programme}</dd>
          </div>
          <div>
            <dt className="label">Funding</dt>
            <dd className="mt-0.5 text-[var(--ov-text)]">{result.opportunity.funding}</dd>
          </div>
          <div>
            <dt className="label">Duration</dt>
            <dd className="mt-0.5 text-[var(--ov-text)]">{result.opportunity.duration}</dd>
          </div>
          <div>
            <dt className="label">Start Date</dt>
            <dd className="mt-0.5 font-mono text-xs text-[var(--ov-text)]">
              {result.opportunity.startDate ?? 'Not stated / not verified'}
            </dd>
          </div>
          <div>
            <dt className="label">Deadline & Time Zone</dt>
            <dd className="mt-0.5 font-mono text-xs text-[var(--ov-text)]">
              {result.opportunity.deadline ?? 'Not stated / not verified'}
              {result.opportunity.timeZone ? ` (${result.opportunity.timeZone})` : ''}
            </dd>
          </div>
          <div>
            <dt className="label">Days Remaining</dt>
            <dd className="mt-0.5 font-mono text-xs text-[var(--ov-navy)]">
              {result.opportunity.daysRemaining === null
                ? '—'
                : result.opportunity.daysRemaining < 0
                  ? `Closed (${Math.abs(result.opportunity.daysRemaining)}d ago)`
                  : `${result.opportunity.daysRemaining} days`}
            </dd>
          </div>
          <div>
            <dt className="label">Official Application Link</dt>
            <dd className="mt-0.5">
              {result.opportunity.officialApplicationLink ? (
                <a
                  href={result.opportunity.officialApplicationLink}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-xs font-medium text-[var(--ov-primary)]"
                >
                  Open official portal
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                </a>
              ) : (
                <span className="text-xs text-[var(--ov-text-muted)]">Not stated / not verified</span>
              )}
            </dd>
          </div>
        </dl>
      </section>

      {/* D. Criterion-by-criterion comparison */}
      <section aria-labelledby="criteria-heading" className="card">
        <div className="border-b border-[var(--ov-border)] px-5 py-3.5">
          <h3 id="criteria-heading" className="text-sm font-semibold text-[var(--ov-navy)]">
            D. Criterion-by-Criterion Comparison
          </h3>
        </div>
        {result.criteria.length === 0 ? (
          <p className="p-5 text-xs text-[var(--ov-text-muted)]">
            No criterion matrix extracted for this verdict.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-[var(--ov-border)] bg-[var(--ov-bg)]">
                  <th scope="col" className="px-4 py-2.5 label">Requirement</th>
                  <th scope="col" className="px-4 py-2.5 label">Official Rule</th>
                  <th scope="col" className="px-4 py-2.5 label">Matching Profile Evidence</th>
                  <th scope="col" className="px-4 py-2.5 label">Outcome</th>
                  <th scope="col" className="px-4 py-2.5 label">Supporting Source</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--ov-border)]">
                {result.criteria.map((c) => (
                  <tr key={c.id}>
                    <td className="px-4 py-3 font-medium text-[var(--ov-navy)]">{c.requirement}</td>
                    <td className="px-4 py-3 text-[var(--ov-text)]">{c.officialRule}</td>
                    <td className="px-4 py-3 text-[var(--ov-text-muted)]">{c.matchingProfileEvidence}</td>
                    <td className={`px-4 py-3 ${outcomeStyle(c.outcome)}`}>{c.outcome}</td>
                    <td className="px-4 py-3">
                      {c.supportingSourceUrl ? (
                        <a
                          href={c.supportingSourceUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-[var(--ov-primary)]"
                        >
                          Source
                        </a>
                      ) : (
                        <span className="text-[var(--ov-text-dim)]">—</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* E & F. Funding/Fees + Missing Requirements */}
      <div className="grid gap-6 lg:grid-cols-2">
        <section className="card p-5 space-y-2.5">
          <h3 className="text-sm font-semibold text-[var(--ov-navy)] border-b border-[var(--ov-border)] pb-2">
            E. Funding and Fees
          </h3>
          <dl className="space-y-2 text-xs">
            <div>
              <dt className="label">Summary</dt>
              <dd className="text-[var(--ov-text)]">{result.fundingAndFees.fundingSummary}</dd>
            </div>
            <div>
              <dt className="label">Application Fee</dt>
              <dd className="text-[var(--ov-text)]">{result.fundingAndFees.applicationFee}</dd>
            </div>
            <div>
              <dt className="label">Tuition Coverage</dt>
              <dd className="text-[var(--ov-text)]">{result.fundingAndFees.tuitionCoverage}</dd>
            </div>
            <div>
              <dt className="label">Stipend Details</dt>
              <dd className="text-[var(--ov-text)]">{result.fundingAndFees.stipendDetails}</dd>
            </div>
          </dl>
        </section>

        <section className="card p-5 space-y-2.5">
          <h3 className="text-sm font-semibold text-[var(--ov-navy)] border-b border-[var(--ov-border)] pb-2">
            F. Missing Requirements
          </h3>
          {result.missingRequirements.length === 0 ? (
            <p className="text-xs text-[var(--ov-text-muted)]">None identified.</p>
          ) : (
            <ul className="list-disc pl-5 text-xs text-[var(--ov-text)] space-y-1">
              {result.missingRequirements.map((req) => (
                <li key={req}>{req}</li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {/* G, H, I */}
      <div className="grid gap-6 lg:grid-cols-3">
        <section className="card p-5 space-y-2">
          <h3 className="text-sm font-semibold text-[var(--ov-navy)] border-b border-[var(--ov-border)] pb-2">
            G. Prioritized Actions
          </h3>
          {result.prioritizedActions.length === 0 ? (
            <p className="text-xs text-[var(--ov-text-muted)]">No active actions generated.</p>
          ) : (
            <ul className="space-y-2 text-xs">
              {result.prioritizedActions.map((a) => (
                <li key={a.id} className="border-b border-[var(--ov-border)] pb-2 last:border-0 last:pb-0">
                  <p className="font-medium text-[var(--ov-navy)]">{a.title}</p>
                  <p className="text-[var(--ov-text-muted)] font-mono">
                    {a.priority} · {a.dueDate ?? 'No due date'} ({a.dateType})
                  </p>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="card p-5 space-y-2">
          <h3 className="text-sm font-semibold text-[var(--ov-navy)] border-b border-[var(--ov-border)] pb-2">
            H. Official Sources & Verification Time
          </h3>
          <p className="text-xs text-[var(--ov-text-muted)] font-mono">
            Verified at: {result.verifiedAt ?? 'Not verified'}
          </p>
          {result.officialSources.length === 0 ? (
            <p className="text-xs text-[var(--ov-text-muted)]">No verified official source URLs recorded.</p>
          ) : (
            <ul className="space-y-1.5 text-xs">
              {result.officialSources.map((s) => (
                <li key={s.url}>
                  <a
                    href={s.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-[var(--ov-primary)] break-all"
                  >
                    {s.title}
                  </a>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="card p-5 space-y-2">
          <h3 className="text-sm font-semibold text-[var(--ov-navy)] border-b border-[var(--ov-border)] pb-2">
            I. AI Provider & Run Metadata
          </h3>
          <dl className="space-y-1.5 text-xs">
            <div>
              <dt className="label">Requested / Resolved Provider</dt>
              <dd className="text-[var(--ov-text)]">
                {result.metadata.requestedProvider} → {result.metadata.resolvedProvider}
              </dd>
            </div>
            <div>
              <dt className="label">Model & Depth</dt>
              <dd className="font-mono text-[var(--ov-text)]">
                {result.metadata.model} · {result.metadata.depth}
              </dd>
            </div>
            <div>
              <dt className="label">Run ID</dt>
              <dd className="font-mono text-[var(--ov-text-muted)]">{result.runId}</dd>
            </div>
          </dl>
        </section>
      </div>
    </div>
  );
}
