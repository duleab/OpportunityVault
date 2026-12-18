import { Link } from 'react-router-dom';
import { Check } from 'lucide-react';
import type { PreparationTaskItem } from '../../types/dashboard.types';

interface PreparationTasksSectionProps {
  tasks: PreparationTaskItem[];
  showDemo: boolean;
  onToggleDemo: () => void;
  onToggleDemoComplete: (taskId: string) => void;
}

export function PreparationTasksSection({
  tasks,
  showDemo,
  onToggleDemo,
  onToggleDemoComplete,
}: PreparationTasksSectionProps) {
  const incomplete = tasks.filter((t) => !t.completed);

  return (
    <section aria-labelledby="prep-tasks-heading" className="card flex flex-col">
      <div className="flex items-center justify-between gap-2 border-b border-[var(--ov-border)] px-5 py-3.5">
        <div>
          <div className="flex items-center gap-2">
            <h2 id="prep-tasks-heading" className="text-base font-semibold text-[var(--ov-navy)]">
              Preparation Tasks
            </h2>
            {showDemo && (
              <span className="border border-[var(--ov-border-strong)] px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-[var(--ov-text-muted)]">
                DEMO
              </span>
            )}
          </div>
          <p className="text-xs text-[var(--ov-text-muted)]">
            {showDemo
              ? 'Isolated demo fixture — changes do not modify production records.'
              : 'Backend task table pending Phase 4 migration.'}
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

      {!showDemo || incomplete.length === 0 ? (
        <div className="p-5 space-y-2">
          <p className="text-sm text-[var(--ov-text-muted)]">
            {showDemo
              ? 'All demo tasks marked complete in preview.'
              : 'No persisted preparation tasks yet.'}
          </p>
          <Link to="/tasks" className="inline-block text-xs font-medium text-[var(--ov-primary)]">
            Open Tasks view →
          </Link>
        </div>
      ) : (
        <ul className="divide-y divide-[var(--ov-border)]">
          {incomplete.map((task) => (
            <li key={task.id} className="flex items-start justify-between gap-3 px-5 py-3">
              <div className="min-w-0">
                <p className="text-sm font-medium text-[var(--ov-navy)]">{task.title}</p>
                <p className="text-xs text-[var(--ov-text-muted)] truncate">{task.opportunityTitle}</p>
                <p className="mt-1 text-xs text-[var(--ov-text-muted)] font-mono">
                  Priority: {task.priority} · Due {task.dueDate} ({task.dateType})
                </p>
              </div>
              <button
                type="button"
                onClick={() => onToggleDemoComplete(task.id)}
                aria-label={`Complete demo task ${task.title}`}
                className="inline-flex min-h-[36px] shrink-0 items-center gap-1 rounded border border-[var(--ov-border)] bg-[var(--ov-surface)] px-2.5 py-1 text-xs font-medium text-[var(--ov-navy)] hover:bg-[var(--ov-bg)]"
              >
                <Check className="h-3.5 w-3.5 text-[var(--ov-teal)]" aria-hidden="true" />
                Complete
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
