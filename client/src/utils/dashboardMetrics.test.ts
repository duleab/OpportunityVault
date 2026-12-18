import { describe, expect, it } from 'vitest';
import type { Opportunity } from '../types/opportunity.types';
import {
  calculateDaysRemaining,
  computeDashboardMetrics,
  getUpcomingDeadlineRows,
  mapApplicationRow,
} from './dashboardMetrics';

function makeOpp(overrides: Partial<Opportunity> = {}): Opportunity {
  return {
    id: 'opp-1',
    userId: 'user-1',
    name: 'Test Scholarship',
    organization: 'Test University',
    description: 'Desc',
    type: 'SCHOLARSHIP',
    level: 'master',
    field: 'CS',
    countries: ['Germany'],
    isRemote: false,
    isOnline: false,
    deadline: '2026-12-25T23:59:00Z',
    startDate: null,
    duration: '2 years',
    hasFee: false,
    feeAmount: null,
    funding: 'Fully funded',
    applicationLink: 'https://example.edu/apply',
    sourceUrl: 'https://example.edu/call',
    websiteUrl: 'https://example.edu',
    eligibility: null,
    requirements: ['Transcript'],
    languageReq: 'IELTS 6.5',
    isUrgent: false,
    urgencyLevel: 'medium',
    urgency: { level: 'medium', daysLeft: 7, label: '7d left', color: '', isUrgent: false },
    status: 'SAVED',
    appliedAt: null,
    rejectedReason: null,
    notes: null,
    rawText: 'raw',
    aiExtractedData: {},
    notificationsSent: [],
    lastNotifiedAt: null,
    createdAt: '2026-12-10T00:00:00Z',
    updatedAt: '2026-12-18T00:00:00Z',
    ...overrides,
  };
}

describe('dashboardMetrics', () => {
  const now = new Date('2026-12-18T09:00:00Z');

  it('excludes expired opportunities from upcoming deadlines', () => {
    const expiredByDate = makeOpp({ id: 'past', deadline: '2026-12-10T12:00:00Z', status: 'PLANNING' });
    const expiredByStatus = makeOpp({ id: 'stat', deadline: '2026-12-28T12:00:00Z', status: 'EXPIRED' });
    const valid = makeOpp({ id: 'ok', deadline: '2026-12-25T12:00:00Z', status: 'IN_PROGRESS' });

    const upcoming = getUpcomingDeadlineRows([expiredByDate, expiredByStatus, valid], now);
    expect(upcoming.map((u) => u.id)).toEqual(['ok']);
    expect(calculateDaysRemaining(valid.deadline, now)).toBe(7);
  });

  it('never counts drafts as submitted and separates verified from unverified verdicts', () => {
    const draft = makeOpp({ id: 'd1', status: 'SAVED' });
    const inProgress = makeOpp({ id: 'd2', status: 'IN_PROGRESS' });
    const applied = makeOpp({ id: 'a1', status: 'APPLIED', appliedAt: '2026-12-15T00:00:00Z' });
    const expired = makeOpp({ id: 'e1', status: 'EXPIRED', deadline: '2026-12-01T00:00:00Z' });

    const metrics = computeDashboardMetrics([draft, inProgress, applied, expired], [], [], now);
    expect(metrics.activeApplications).toBe(3); // draft + inProgress + applied (excludes expired)
    expect(metrics.submittedApplications).toBe(1); // only APPLIED, never drafts
    expect(metrics.upcomingDeadlines).toBe(2); // draft + inProgress (applied is already submitted)

    const mappedDraft = mapApplicationRow(draft, now);
    expect(mappedDraft.verdict).toBe('Unverified');
    expect(mappedDraft.verdictVerified).toBe(false);
    expect(mappedDraft.deadlineVerified).toBe(false);
  });
});
