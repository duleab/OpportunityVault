import type { AnalysisStageState } from '../../types/analyzer.types';

interface AnalyzerProgressProps {
  stages: AnalysisStageState[];
  running: boolean;
}

const STATUS_LABEL: Record<AnalysisStageState['status'], string> = {
  pending: 'Pending',
  in_progress: 'In progress',
  completed: 'Confirmed',
  failed: 'Failed',
  blocked: 'Blocked',
};

const STATUS_CLASS: Record<AnalysisStageState['status'], string> = {
  pending: 'text-[var(--ov-text-muted)]',
  in_progress: 'text-[var(--ov-primary)] font-medium',
  completed: 'text-[var(--ov-teal)] font-medium',
  failed: 'text-[var(--ov-danger)] font-medium',
  blocked: 'text-[var(--ov-warning)] font-medium',
};

export function AnalyzerProgress({ stages, running }: AnalyzerProgressProps) {
  return (
    <section aria-labelledby="analysis-progress-heading" className="card p-5 space-y-4">
      <div className="flex items-center justify-between gap-2 border-b border-[var(--ov-border)] pb-3">
        <div>
          <h2 id="analysis-progress-heading" className="text-base font-semibold text-[var(--ov-navy)]">
            Analysis Progress
          </h2>
          <p className="text-xs text-[var(--ov-text-muted)]">
            Stages are marked confirmed only when reported by the backend verification service.
          </p>
        </div>
        {running && (
          <span role="status" aria-live="polite" className="text-xs font-medium text-[var(--ov-primary)]">
            Awaiting backend confirmation…
          </span>
        )}
      </div>

      <ol className="divide-y divide-[var(--ov-border)]">
        {stages.map((stage, index) => {
          const isConfirmedComplete = stage.status === 'completed' && stage.confirmedByBackend;
          const displayStatus =
            stage.status === 'completed' && !stage.confirmedByBackend ? 'pending' : stage.status;

          return (
            <li key={stage.id} className="flex items-start justify-between gap-3 py-2.5">
              <div className="flex items-start gap-3">
                <span className="mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-[var(--ov-border)] text-[11px] font-mono text-[var(--ov-navy)]">
                  {index + 1}
                </span>
                <div>
                  <p className="text-sm font-medium text-[var(--ov-navy)]">{stage.label}</p>
                  {stage.detail && (
                    <p className="text-xs text-[var(--ov-text-muted)]">{stage.detail}</p>
                  )}
                </div>
              </div>
              <span className={`text-xs shrink-0 ${STATUS_CLASS[displayStatus]}`}>
                {isConfirmedComplete ? 'Confirmed' : STATUS_LABEL[displayStatus]}
              </span>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
