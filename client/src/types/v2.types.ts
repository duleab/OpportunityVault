import type { AppStatus } from './opportunity.types';
import type { EligibilityVerdict, ResearchFitLevel } from './analyzer.types';

export type V2ApplicationStatus =
  | 'Discovered'
  | 'Eligibility Review'
  | 'Qualified'
  | 'Drafting'
  | 'Ready for Review'
  | 'Approved'
  | 'Submitted'
  | 'Interview/Decision'
  | 'Closed';

export const V2_APPLICATION_STATUSES: V2ApplicationStatus[] = [
  'Discovered',
  'Eligibility Review',
  'Qualified',
  'Drafting',
  'Ready for Review',
  'Approved',
  'Submitted',
  'Interview/Decision',
  'Closed',
];

export type TaskStatus =
  | 'Not Started'
  | 'In Progress'
  | 'Waiting'
  | 'Completed'
  | 'Cancelled';

export const TASK_STATUSES: TaskStatus[] = [
  'Not Started',
  'In Progress',
  'Waiting',
  'Completed',
  'Cancelled',
];

export type TaskPriority = 'Critical' | 'High' | 'Medium' | 'Low';
export const TASK_PRIORITIES: TaskPriority[] = ['Critical', 'High', 'Medium', 'Low'];

export type DeadlineKind = 'Official' | 'Internal';

export type EvidenceTier =
  | 'User-provided statement'
  | 'Uploaded supporting document'
  | 'Verified extracted document evidence';

export interface SubmissionEvidence {
  confirmationReference: string;
  submittedAt: string;
  portalUrl?: string;
  receiptNote?: string;
}

export interface V2ApplicationRecord {
  id: string;
  legacyOpportunityId?: string;
  officialCallKey: string;
  intake: string;
  title: string;
  institution: string;
  country: string;
  eligibility: EligibilityVerdict;
  fit: ResearchFitLevel;
  funding: string;
  fundingAmountSummary: string;
  applicationFee: string;
  officialDeadline: string | null;
  sourceTimeZone: string | null;
  sourceHasTime: boolean;
  daysRemaining: number | null;
  status: V2ApplicationStatus;
  legacyStatus?: AppStatus;
  /** Notes stored on the legacy opportunity record (used to preserve submission evidence). */
  legacyNotes?: string | null;
  nextAction: string;
  officialApplicationLink: string | null;
  verificationSourceUrl: string | null;
  verifiedAt: string | null;
  isDemo: boolean;
  submissionEvidence: SubmissionEvidence | null;
  criteria: {
    id: string;
    requirement: string;
    rule: string;
    evidence: string;
    outcome: 'Met' | 'Not Evidenced' | 'Unmet';
    mandatory: boolean;
  }[];
  requiredDocuments: {
    id: string;
    name: string;
    status: 'Missing' | 'Uploaded' | 'Verified';
    evidenceTier?: EvidenceTier;
  }[];
  supervisorAndReferees: {
    supervisorRequired: boolean;
    supervisorStatus: string;
    refereesRequiredCount: number;
    refereesAssigned: string[];
  };
  timeline: {
    id: string;
    status: V2ApplicationStatus;
    changedAt: string;
    note: string;
  }[];
  activityHistory: {
    id: string;
    timestamp: string;
    actor: string;
    message: string;
  }[];
  reminderSchedule: {
    id: string;
    label: string;
    offsetDays: number;
    channel: 'Telegram' | 'ntfy' | 'In-App';
    scheduledFor: string | null;
    status: 'Pending' | 'Suppressed' | 'Not configured';
  }[];
}

export interface V2TaskRecord {
  id: string;
  applicationId: string;
  opportunityTitle: string;
  requirementType: string;
  description: string;
  dueDate: string | null;
  deadlineKind: DeadlineKind;
  status: TaskStatus;
  priority: TaskPriority;
  ownerOrContact: string;
  supportingUrl: string | null;
  completedAt: string | null;
  cancelledAt?: string | null;
  notes: string;
  remindersSuppressed: boolean;
  auditLog: {
    id: string;
    timestamp: string;
    action: string;
  }[];
  isDemo: boolean;
}
