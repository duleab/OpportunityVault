import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { EmptyState } from '../components/ui/StateFeedback';

interface V2ModulePageProps {
  title: string;
  description: string;
  nextHref?: string;
  nextLabel?: string;
  secondaryHref?: string;
  secondaryLabel?: string;
}

export function V2ModulePage({
  title,
  description,
  nextHref = '/dashboard',
  nextLabel = 'Back to Dashboard',
  secondaryHref = '/opportunities',
  secondaryLabel = 'View Opportunities',
}: V2ModulePageProps) {
  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-1 border-b border-[var(--ov-border)] pb-4">
        <h1>{title}</h1>
        <p className="text-sm text-[var(--ov-text-muted)]">{description}</p>
      </div>

      <EmptyState
        title={`${title} workspace ready`}
        description="This Opportunity Vault V2 section will connect to dedicated account-owned backend tables in the upcoming schema phase. Existing opportunity records remain safe in Opportunities."
        action={
          <div className="flex flex-wrap items-center justify-center gap-3">
            <Link
              to={nextHref}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-md bg-[var(--ov-primary)] px-4 py-2 text-sm font-medium text-white hover:bg-[var(--ov-primary-hover)] hover:no-underline"
            >
              {nextLabel}
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
            <Link
              to={secondaryHref}
              className="inline-flex min-h-[40px] items-center rounded-md border border-[var(--ov-border)] bg-[var(--ov-surface)] px-4 py-2 text-sm font-medium text-[var(--ov-text)] hover:bg-[var(--ov-bg)] hover:no-underline"
            >
              {secondaryLabel}
            </Link>
          </div>
        }
      />
    </div>
  );
}
