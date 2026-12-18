import { differenceInCalendarDays } from 'date-fns';
import type { AppStatus, Opportunity } from '../types/opportunity.types';
import type {
  ActivityEventItem,
  DashboardSummaryMetrics,
  EligibilityReviewItem,
  EligibilityVerdictLabel,
  NormalizedApplicationRow,
  PreparationTaskItem,
} from '../types/dashboard.types';

const CLOSED_OR_INACTIVE_STATUSES = new Set<AppStatus>([
  'ACCEPTED',
  'REJECTED',
  'WITHDRAWN',
  'SKIPPED',
  'EXPIRED',
]);

// Draft / preparation stages must NEVER be counted as submitted applications.
const SUBMITTED_STATUSES = new Set<AppStatus>([
  'APPLIED',
  'INTERVIEW',
  'ACCEPTED',
  'REJECTED',
]);

export function calculateDaysRemaining(
  deadlineIso: string | null | undefined,
  now: Date = new Date()
): number | null {
  if (!deadlineIso) return null;
  const parsed = new Date(deadlineIso);
  if (Number.isNaN(parsed.getTime())) return null;
  return differenceInCalendarDays(parsed, now);
}

export function isExpiredOpportunity(
  opp: Pick<Opportunity, 'status' | 'deadline'>,
  now: Date = new Date()
): boolean {
  if (opp.status === 'EXPIRED') return true;
  const days = calculateDaysRemaining(opp.deadline, now);
  return days !== null && days < 0;
}

export function deriveNextAction(opp: Opportunity, daysLeft: number | null): string {
  if (opp.status === 'APPLIED') return 'Await review / track portal';
  if (opp.status === 'INTERVIEW') return 'Prepare interview materials';
  if (opp.status === 'ACCEPTED') return 'Confirm enrollment / onboarding';
  if (opp.status === 'REJECTED' || opp.status === 'WITHDRAWN' || opp.status === 'SKIPPED') {
    return 'Archived — no action';
  }
  if (opp.status === 'EXPIRED' || (daysLeft !== null && daysLeft < 0)) {
    return 'Closed — verify next cycle';
  }
  if (opp.requirements.length > 0) {
    return `Prepare: ${opp.requirements[0]}`;
  }
  if (daysLeft !== null && daysLeft <= 3) return 'Finalize & submit application';
  return 'Verify official call & checklist';
}

export function mapApplicationRow(
  opp: Opportunity,
  now: Date = new Date()
): NormalizedApplicationRow {
  const daysRemaining = calculateDaysRemaining(opp.deadline, now);
  const expired = isExpiredOpportunity(opp, now);

  // V1 records do not carry a server-verified eligibility assessment; never claim Eligible unverified.
  const rawVerdict = (opp.aiExtractedData?.verdict as EligibilityVerdictLabel | undefined) ?? undefined;
  const verdict: EligibilityVerdictLabel = expired
    ? 'Expired'
    : rawVerdict ?? 'Unverified';
  const verdictVerified = Boolean(rawVerdict && rawVerdict !== 'Unverified');

  const sourceTimeZone =
    typeof opp.aiExtractedData?.sourceTimeZone === 'string'
      ? opp.aiExtractedData.sourceTimeZone
      : null;

  return {
    id: opp.id,
    title: opp.name,
    institution: opp.organization ?? 'Institution not stated',
    country: opp.countries.length > 0 ? opp.countries.join(', ') : 'Not stated',
    verdict,
    verdictVerified,
    status: opp.status,
    funding: opp.funding ?? 'Not stated',
    deadline: opp.deadline,
    sourceTimeZone,
    deadlineVerified: Boolean(sourceTimeZone),
    daysRemaining,
    nextAction: deriveNextAction(opp, daysRemaining),
  };
}

export function getUpcomingDeadlineRows(
  opportunities: Opportunity[],
  now: Date = new Date()
): NormalizedApplicationRow[] {
  return opportunities
    .filter((opp) => {
      if (CLOSED_OR_INACTIVE_STATUSES.has(opp.status)) return false;
      if (opp.status === 'APPLIED' || opp.status === 'INTERVIEW') return false;
      const days = calculateDaysRemaining(opp.deadline, now);
      return days !== null && days >= 0;
    })
    .map((opp) => mapApplicationRow(opp, now))
    .sort((a, b) => (a.daysRemaining ?? 9999) - (b.daysRemaining ?? 9999));
}

export function computeDashboardMetrics(
  opportunities: Opportunity[],
  tasks: PreparationTaskItem[] = [],
  reviews: EligibilityReviewItem[] = [],
  now: Date = new Date()
): DashboardSummaryMetrics {
  const activeApplications = opportunities.filter((opp) => {
    if (CLOSED_OR_INACTIVE_STATUSES.has(opp.status)) return false;
    if (isExpiredOpportunity(opp, now) && opp.status !== 'APPLIED' && opp.status !== 'INTERVIEW') {
      return false;
    }
    return true;
  }).length;

  const upcomingDeadlines = getUpcomingDeadlineRows(opportunities, now).length;
  const submittedApplications = opportunities.filter((opp) => SUBMITTED_STATUSES.has(opp.status)).length;
  const pendingTasks = tasks.filter((t) => !t.completed).length;

  // Conditional or unverified review queue items are counted separately and never as eligible.
  const pendingEligibilityReviews = reviews.length;

  return {
    activeApplications,
    upcomingDeadlines,
    pendingTasks,
    submittedApplications,
    pendingEligibilityReviews,
  };
}

export function deriveRecentActivityFromOpportunities(
  opportunities: Opportunity[]
): ActivityEventItem[] {
  return [...opportunities]
    .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime())
    .slice(0, 8)
    .map((opp) => {
      const category: ActivityEventItem['category'] =
        opp.status === 'APPLIED' ? 'Submission' : 'Application';
      const actionLabel =
        opp.status === 'APPLIED'
          ? `Submitted application: ${opp.name}`
          : `Updated ${opp.name} (${opp.status.toLowerCase().replace('_', ' ')})`;
      return {
        id: `opp-${opp.id}`,
        category,
        message: actionLabel,
        timestamp: opp.updatedAt,
        href: `/opportunities/${opp.id}`,
      };
    });
}

// Explicitly isolated DEMO fixtures used only when backend V2 task/review tables are unavailable.
export const DEMO_PREPARATION_TASKS: PreparationTaskItem[] = [
  {
    id: 'demo-task-1',
    opportunityId: 'demo-opp-1',
    opportunityTitle: 'ETH Zurich Excellence Scholarship (DEMO)',
    title: 'Request two academic reference letters',
    priority: 'High',
    dueDate: '2026-12-28',
    dateType: 'Internal',
    completed: false,
    isDemo: true,
  },
  {
    id: 'demo-task-2',
    opportunityId: 'demo-opp-2',
    opportunityTitle: 'DAAD Research Grants (DEMO)',
    title: 'Confirm host supervisor acceptance letter',
    priority: 'High',
    dueDate: '2027-01-05',
    dateType: 'Official',
    completed: false,
    isDemo: true,
  },
];

export const DEMO_ELIGIBILITY_REVIEWS: EligibilityReviewItem[] = [
  {
    id: 'demo-rev-1',
    opportunityId: 'demo-opp-3',
    opportunityTitle: 'Gates Cambridge Scholarship (DEMO)',
    institution: 'University of Cambridge',
    verdict: 'Conditionally Eligible',
    missingEvidence: ['Verified IELTS Academic 7.5 score sheet not yet uploaded'],
    deadline: '2027-01-07T23:59:00Z',
    isDemo: true,
  },
];
