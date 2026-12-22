import { differenceInCalendarDays } from 'date-fns';
import type { AppStatus, Opportunity } from '../types/opportunity.types';
import type {
  SubmissionEvidence,
  V2ApplicationRecord,
  V2ApplicationStatus,
} from '../types/v2.types';
import type { EligibilityVerdict, ResearchFitLevel } from '../types/analyzer.types';

export function mapLegacyStatusToV2(status: AppStatus): V2ApplicationStatus {
  switch (status) {
    case 'SAVED':
      return 'Discovered';
    case 'PLANNING':
      return 'Drafting';
    case 'IN_PROGRESS':
      return 'Ready for Review';
    case 'APPLIED':
      return 'Submitted';
    case 'INTERVIEW':
      return 'Interview/Decision';
    case 'ACCEPTED':
    case 'REJECTED':
    case 'WITHDRAWN':
    case 'SKIPPED':
    case 'EXPIRED':
      return 'Closed';
    default:
      return 'Discovered';
  }
}

const CLOSED_LEGACY_STATUSES: AppStatus[] = ['ACCEPTED', 'REJECTED', 'WITHDRAWN', 'SKIPPED', 'EXPIRED'];

/**
 * Maps a V2 status back to the legacy enum.
 * When the record is already in a closed legacy state (e.g. ACCEPTED), choosing "Closed"
 * keeps that exact outcome instead of overwriting it with WITHDRAWN.
 */
export function mapV2StatusToLegacy(status: V2ApplicationStatus, currentLegacy?: AppStatus): AppStatus {
  if (status === 'Closed' && currentLegacy && CLOSED_LEGACY_STATUSES.includes(currentLegacy)) {
    return currentLegacy;
  }
  switch (status) {
    case 'Discovered':
    case 'Eligibility Review':
    case 'Qualified':
      return 'SAVED';
    case 'Drafting':
      return 'PLANNING';
    case 'Ready for Review':
    case 'Approved':
      return 'IN_PROGRESS';
    case 'Submitted':
      return 'APPLIED';
    case 'Interview/Decision':
      return 'INTERVIEW';
    case 'Closed':
      return 'WITHDRAWN';
    default:
      return 'SAVED';
  }
}

const SUBMISSION_NOTE_RE = /Submission confirmation reference: (.+?) \| submitted at: (\S+)/;

/** Builds the audit line appended to a legacy record's notes when it is marked Submitted. */
export function buildSubmissionNote(evidence: SubmissionEvidence): string {
  const portal = evidence.portalUrl ? ` | portal: ${evidence.portalUrl}` : '';
  return `Submission confirmation reference: ${evidence.confirmationReference} | submitted at: ${evidence.submittedAt}${portal}`;
}

export function parseSubmissionEvidenceFromNotes(
  notes: string | null | undefined
): Pick<SubmissionEvidence, 'confirmationReference' | 'submittedAt'> | null {
  if (!notes) return null;
  // Use the most recent recorded submission line.
  const lines = notes.split('\n').reverse();
  for (const line of lines) {
    const m = line.match(SUBMISSION_NOTE_RE);
    if (m) return { confirmationReference: m[1].trim(), submittedAt: m[2].trim() };
  }
  return null;
}

export function computeDaysRemaining(deadline: string | null, now: Date = new Date()): number | null {
  if (!deadline) return null;
  const d = new Date(deadline);
  if (Number.isNaN(d.getTime())) return null;
  return differenceInCalendarDays(d, now);
}

export function mapOpportunityToV2Application(
  opp: Opportunity,
  now: Date = new Date()
): V2ApplicationRecord {
  const daysRemaining = computeDaysRemaining(opp.deadline, now);
  const expired = opp.status === 'EXPIRED' || (daysRemaining !== null && daysRemaining < 0);
  const storedVerdict = opp.aiExtractedData?.verdict as EligibilityVerdict | undefined;
  const eligibility: EligibilityVerdict = expired ? 'Expired' : storedVerdict ?? 'Unverified';
  const storedFit = opp.aiExtractedData?.researchFit as ResearchFitLevel | undefined;
  const fit: ResearchFitLevel = storedFit ?? 'Moderate';
  const v2Status = mapLegacyStatusToV2(opp.status);

  const sourceTimeZone =
    typeof opp.aiExtractedData?.sourceTimeZone === 'string'
      ? opp.aiExtractedData.sourceTimeZone
      : null;

  const storedRef = parseSubmissionEvidenceFromNotes(opp.notes);
  const submissionEvidence: SubmissionEvidence | null =
    opp.status === 'APPLIED' || opp.status === 'INTERVIEW' || opp.status === 'ACCEPTED'
      ? {
          confirmationReference:
            storedRef?.confirmationReference ??
            (typeof opp.aiExtractedData?.confirmationReference === 'string'
              ? opp.aiExtractedData.confirmationReference
              : `Legacy status (${opp.status})`),
          submittedAt: storedRef?.submittedAt ?? opp.appliedAt ?? opp.updatedAt,
          portalUrl: opp.applicationLink ?? undefined,
        }
      : null;

  return {
    id: opp.id,
    legacyOpportunityId: opp.id,
    officialCallKey: `${(opp.organization ?? opp.name).toLowerCase().replace(/[^a-z0-9]+/g, '-')}::default`,
    intake: 'Unspecified intake',
    title: opp.name,
    institution: opp.organization ?? 'Institution not stated',
    country: opp.countries.length > 0 ? opp.countries.join(', ') : 'Not stated',
    eligibility,
    fit,
    funding: opp.funding ?? 'Not stated',
    fundingAmountSummary: opp.funding ?? 'Not stated',
    applicationFee: opp.hasFee ? opp.feeAmount ?? 'Fee required' : 'Not stated / none flagged',
    officialDeadline: opp.deadline,
    sourceTimeZone,
    sourceHasTime: Boolean(opp.deadline && opp.deadline.includes('T') && !opp.deadline.endsWith('T00:00:00.000Z')),
    daysRemaining,
    status: v2Status,
    legacyStatus: opp.status,
    legacyNotes: opp.notes,
    nextAction:
      v2Status === 'Submitted'
        ? 'Await decision / track portal'
        : v2Status === 'Closed'
          ? 'Archived'
          : opp.requirements[0] ?? 'Verify official requirements & checklist',
    officialApplicationLink: opp.applicationLink,
    verificationSourceUrl: opp.sourceUrl ?? opp.websiteUrl,
    verifiedAt: typeof opp.aiExtractedData?.verifiedAt === 'string' ? opp.aiExtractedData.verifiedAt : null,
    isDemo: false,
    submissionEvidence,
    criteria: opp.requirements.map((req, idx) => ({
      id: `req-${idx}`,
      requirement: req,
      rule: opp.eligibility ?? 'Extracted requirement from saved call',
      evidence: 'Pending profile verification',
      outcome: 'Not Evidenced' as const,
      mandatory: true,
    })),
    requiredDocuments: opp.requirements.map((req, idx) => ({
      id: `doc-${idx}`,
      name: req,
      status: 'Missing' as const,
    })),
    supervisorAndReferees: {
      supervisorRequired: /supervisor|advisor/i.test(opp.rawText ?? ''),
      supervisorStatus: 'Not verified',
      refereesRequiredCount: /recommend|referee|reference/i.test(opp.rawText ?? '') ? 2 : 0,
      refereesAssigned: [],
    },
    timeline: [
      {
        id: 'tl-created',
        status: 'Discovered',
        changedAt: opp.createdAt,
        note: 'Record created in OpportunityVault',
      },
      ...(v2Status !== 'Discovered'
        ? [
            {
              id: 'tl-current',
              status: v2Status,
              changedAt: opp.updatedAt,
              note: `Mapped from status ${opp.status}`,
            },
          ]
        : []),
    ],
    activityHistory: [
      {
        id: 'act-1',
        timestamp: opp.updatedAt,
        actor: 'Account owner',
        message: `Latest update (${v2Status})`,
      },
    ],
    reminderSchedule: opp.deadline
      ? [
          {
            id: 'rem-3d',
            label: 'Application deadline reminder (3 days before)',
            offsetDays: 3,
            channel: opp.notificationsSent.includes(3) ? 'ntfy' : 'In-App',
            scheduledFor: opp.deadline,
            status: 'Pending',
          },
          {
            id: 'rem-0d',
            label: 'Application deadline day reminder',
            offsetDays: 0,
            channel: opp.notificationsSent.includes(0) ? 'ntfy' : 'In-App',
            scheduledFor: opp.deadline,
            status: 'Pending',
          },
        ]
      : [],
  };
}

export interface ApplicationFilterCriteria {
  search: string;
  country: string;
  eligibility: string;
  fit: string;
  funding: string;
  status: string;
  deadlineFilter: '' | 'upcoming_7' | 'upcoming_30' | 'has_deadline' | 'expired';
  sortBy: 'deadline' | 'title' | 'status' | 'eligibility' | 'fit';
  sortOrder: 'asc' | 'desc';
}

export function filterAndSortApplications(
  apps: V2ApplicationRecord[],
  filters: ApplicationFilterCriteria
): V2ApplicationRecord[] {
  const q = filters.search.trim().toLowerCase();
  const c = filters.country.trim().toLowerCase();
  const f = filters.funding.trim().toLowerCase();

  const filtered = apps.filter((app) => {
    if (q && !app.title.toLowerCase().includes(q) && !app.institution.toLowerCase().includes(q)) {
      return false;
    }
    if (c && !app.country.toLowerCase().includes(c)) return false;
    if (filters.eligibility && app.eligibility !== filters.eligibility) return false;
    if (filters.fit && app.fit !== filters.fit) return false;
    if (f && !app.funding.toLowerCase().includes(f)) return false;
    if (filters.status && app.status !== filters.status) return false;

    if (filters.deadlineFilter === 'upcoming_7') {
      if (app.daysRemaining === null || app.daysRemaining < 0 || app.daysRemaining > 7) return false;
    } else if (filters.deadlineFilter === 'upcoming_30') {
      if (app.daysRemaining === null || app.daysRemaining < 0 || app.daysRemaining > 30) return false;
    } else if (filters.deadlineFilter === 'has_deadline') {
      if (!app.officialDeadline) return false;
    } else if (filters.deadlineFilter === 'expired') {
      if (app.daysRemaining === null || app.daysRemaining >= 0) return false;
    }

    return true;
  });

  return [...filtered].sort((a, b) => {
    let cmp = 0;
    if (filters.sortBy === 'deadline') {
      const da = a.officialDeadline ? new Date(a.officialDeadline).getTime() : Number.MAX_SAFE_INTEGER;
      const db = b.officialDeadline ? new Date(b.officialDeadline).getTime() : Number.MAX_SAFE_INTEGER;
      cmp = da - db;
    } else if (filters.sortBy === 'title') {
      cmp = a.title.localeCompare(b.title);
    } else if (filters.sortBy === 'status') {
      cmp = a.status.localeCompare(b.status);
    } else if (filters.sortBy === 'eligibility') {
      cmp = a.eligibility.localeCompare(b.eligibility);
    } else if (filters.sortBy === 'fit') {
      cmp = a.fit.localeCompare(b.fit);
    }
    return filters.sortOrder === 'desc' ? -cmp : cmp;
  });
}

export function validateSubmissionTransition(
  nextStatus: V2ApplicationStatus,
  evidence?: Partial<SubmissionEvidence> | null
): string | null {
  if (nextStatus !== 'Submitted') return null;
  if (!evidence?.confirmationReference?.trim()) {
    return 'Submission confirmation reference (portal receipt/ID) is required before marking an application Submitted.';
  }
  if (!evidence?.submittedAt?.trim()) {
    return 'Submission timestamp is required before marking an application Submitted.';
  }
  return null;
}

export const DEMO_V2_APPLICATIONS: V2ApplicationRecord[] = [
  {
    id: 'demo-app-eth',
    officialCallKey: 'eth-zurich::esop-2027',
    intake: 'Autumn 2027',
    title: 'ETH Zurich ESOP Master Scholarship (DEMO)',
    institution: 'ETH Zurich',
    country: 'Switzerland',
    eligibility: 'Eligible',
    fit: 'Strong',
    funding: 'Full tuition + CHF 12,000/semester',
    fundingAmountSummary: 'CHF 12,000/semester living & study grant + tuition waiver',
    applicationFee: 'CHF 150',
    officialDeadline: '2027-01-15T23:59:00+01:00',
    sourceTimeZone: 'Europe/Zurich (CET)',
    sourceHasTime: true,
    daysRemaining: 28,
    status: 'Drafting',
    nextAction: 'Finalize thesis pre-proposal and assign 2 referees',
    officialApplicationLink: 'https://example.edu/eth-esop',
    verificationSourceUrl: 'https://example.edu/eth-esop-official',
    verifiedAt: '2026-12-18T03:00:00Z',
    isDemo: true,
    submissionEvidence: null,
    criteria: [
      {
        id: 'c-1',
        requirement: 'Academic Ranking',
        rule: 'Top 10% of Bachelor graduating class',
        evidence: 'BSc transcript verified (Top 5%)',
        outcome: 'Met',
        mandatory: true,
      },
      {
        id: 'c-2',
        requirement: 'Pre-proposal',
        rule: 'Original Master thesis pre-proposal required',
        evidence: 'Draft uploaded in Documents',
        outcome: 'Met',
        mandatory: true,
      },
    ],
    requiredDocuments: [
      { id: 'd-1', name: 'Academic CV', status: 'Verified', evidenceTier: 'Verified extracted document evidence' },
      { id: 'd-2', name: 'Official Bachelor Transcript', status: 'Uploaded', evidenceTier: 'Uploaded supporting document' },
      { id: 'd-3', name: 'Two Academic Reference Letters', status: 'Missing' },
    ],
    supervisorAndReferees: {
      supervisorRequired: false,
      supervisorStatus: 'Not required for ESOP',
      refereesRequiredCount: 2,
      refereesAssigned: ['Prof. H. Mueller'],
    },
    timeline: [
      { id: 't-1', status: 'Discovered', changedAt: '2026-12-01T08:00:00Z', note: 'Analyzed via AI Analyzer' },
      { id: 't-2', status: 'Qualified', changedAt: '2026-12-02T09:00:00Z', note: 'All mandatory rules evidenced' },
      { id: 't-3', status: 'Drafting', changedAt: '2026-12-10T10:00:00Z', note: 'Preparing pre-proposal' },
    ],
    activityHistory: [
      { id: 'a-1', timestamp: '2026-12-10T10:00:00Z', actor: 'Owner', message: 'Moved to Drafting (DEMO)' },
    ],
    reminderSchedule: [
      {
        id: 'r-1',
        label: '3 days before official cutoff',
        offsetDays: 3,
        channel: 'Not configured' === 'Not configured' ? 'In-App' : 'Telegram',
        scheduledFor: '2027-01-12T08:30:00+07:00',
        status: 'Pending',
      },
    ],
  },
];
