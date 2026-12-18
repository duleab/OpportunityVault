import type { AppStatus } from './opportunity.types';

export type EligibilityVerdictLabel =
  | 'Eligible'
  | 'Conditionally Eligible'
  | 'Not Eligible'
  | 'Expired'
  | 'Unverified';

export interface PreparationTaskItem {
  id: string;
  opportunityId: string;
  opportunityTitle: string;
  title: string;
  priority: 'High' | 'Medium' | 'Low';
  dueDate: string;
  dateType: 'Official' | 'Internal';
  completed: boolean;
  isDemo: true;
}

export interface EligibilityReviewItem {
  id: string;
  opportunityId: string;
  opportunityTitle: string;
  institution: string;
  verdict: 'Conditionally Eligible' | 'Unverified';
  missingEvidence: string[];
  deadline: string | null;
  isDemo: true;
}

export interface ActivityEventItem {
  id: string;
  category: 'Analysis' | 'Application' | 'Task' | 'Submission';
  message: string;
  timestamp: string;
  href?: string;
  isDemo?: boolean;
}

export interface DashboardSummaryMetrics {
  activeApplications: number;
  upcomingDeadlines: number;
  pendingTasks: number;
  submittedApplications: number;
  pendingEligibilityReviews: number;
}

export interface NormalizedApplicationRow {
  id: string;
  title: string;
  institution: string;
  country: string;
  verdict: EligibilityVerdictLabel;
  verdictVerified: boolean;
  status: AppStatus;
  funding: string;
  deadline: string | null;
  sourceTimeZone: string | null;
  deadlineVerified: boolean;
  daysRemaining: number | null;
  nextAction: string;
}
