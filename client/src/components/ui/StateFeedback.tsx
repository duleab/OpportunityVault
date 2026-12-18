import type { ReactNode } from 'react';
import { AlertCircle, Inbox } from 'lucide-react';
import { Button } from './Button';

export function LoadingState({
  label = 'Loading data…',
  rows = 3,
}: {
  label?: string;
  rows?: number;
}) {
  return (
    <div role="status" aria-live="polite" className="card p-6 space-y-3">
      <span className="sr-only">{label}</span>
      <div className="h-4 w-40 rounded bg-[var(--ov-surface-2)] animate-pulse" />
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="h-10 w-full rounded bg-[var(--ov-surface-2)] animate-pulse" />
      ))}
    </div>
  );
}

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <div className="card px-6 py-10 text-center">
      <div className="mx-auto mb-3 flex h-10 w-10 items-center justify-center rounded-lg border border-[var(--ov-border)] bg-[var(--ov-bg)] text-[var(--ov-text-muted)]">
        <Inbox className="h-5 w-5" aria-hidden="true" />
      </div>
      <h3 className="text-sm font-semibold text-[var(--ov-navy)]">{title}</h3>
      <p className="mx-auto mt-1 max-w-md text-sm text-[var(--ov-text-muted)]">{description}</p>
      {action && <div className="mt-4 flex justify-center">{action}</div>}
    </div>
  );
}

export function ErrorState({
  title = 'Unable to load section',
  message,
  onRetry,
}: {
  title?: string;
  message: string;
  onRetry?: () => void;
}) {
  return (
    <div role="alert" className="card border-[var(--ov-danger)]/40 px-6 py-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-start gap-3">
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-[var(--ov-danger)]" aria-hidden="true" />
          <div>
            <h3 className="text-sm font-semibold text-[var(--ov-navy)]">{title}</h3>
            <p className="mt-1 text-sm text-[var(--ov-text-muted)]">{message}</p>
          </div>
        </div>
        {onRetry && (
          <Button variant="secondary" size="sm" onClick={onRetry} className="shrink-0">
            Retry
          </Button>
        )}
      </div>
    </div>
  );
}
