import { describe, expect, it } from 'vitest';
import type { Opportunity } from '../types/opportunity.types';
import {
  buildSubmissionNote,
  DEMO_V2_APPLICATIONS,
  filterAndSortApplications,
  mapLegacyStatusToV2,
  mapOpportunityToV2Application,
  mapV2StatusToLegacy,
  parseSubmissionEvidenceFromNotes,
  validateSubmissionTransition,
} from './applicationUtils';

function makeOpp(overrides: Partial<Opportunity> = {}): Opportunity {
  return {
    id: 'opp-legacy-1',
    userId: 'u1',
    name: 'DAAD Research Grant',
    organization: 'DAAD',
    description: null,
    type: 'SCHOLARSHIP',
    level: 'phd',
    field: 'Engineering',
    countries: ['Germany'],
    isRemote: false,
    isOnline: false,
    deadline: '2027-01-20T12:00:00Z',
    startDate: null,
    duration: '12 months',
    hasFee: false,
    feeAmount: null,
    funding: 'EUR 1,300/month',
    applicationLink: 'https://daad.de/apply',
    sourceUrl: 'https://daad.de/call',
    websiteUrl: 'https://daad.de',
    eligibility: 'Masters holders',
    requirements: ['CV', 'Proposal'],
    languageReq: 'IELTS 6.5',
    isUrgent: false,
    urgencyLevel: 'low',
    urgency: { level: 'low', daysLeft: 33, label: '33d left', color: '', isUrgent: false },
    status: 'PLANNING',
    appliedAt: null,
    rejectedReason: null,
    notes: null,
    rawText: 'Supervisor invitation required. Two references.',
    aiExtractedData: { verdict: 'Conditionally Eligible', researchFit: 'Strong' },
    notificationsSent: [],
    lastNotifiedAt: null,
    createdAt: '2026-12-01T00:00:00Z',
    updatedAt: '2026-12-15T00:00:00Z',
    ...overrides,
  };
}

describe('applicationUtils', () => {
  it('maps legacy statuses safely while preserving stable IDs and keeping eligibility separate', () => {
    expect(mapLegacyStatusToV2('SAVED')).toBe('Discovered');
    expect(mapLegacyStatusToV2('PLANNING')).toBe('Drafting');
    expect(mapLegacyStatusToV2('APPLIED')).toBe('Submitted');

    const mapped = mapOpportunityToV2Application(makeOpp(), new Date('2026-12-18T00:00:00Z'));
    expect(mapped.id).toBe('opp-legacy-1');
    expect(mapped.eligibility).toBe('Conditionally Eligible');
    expect(mapped.status).toBe('Drafting');
    expect(mapped.supervisorAndReferees.supervisorRequired).toBe(true);
    expect(mapped.supervisorAndReferees.refereesRequiredCount).toBe(2);
  });

  it('filters by country, eligibility, fit, funding, status, and deadline', () => {
    const app1 = mapOpportunityToV2Application(makeOpp(), new Date('2026-12-18T00:00:00Z'));
    const app2 = DEMO_V2_APPLICATIONS[0];

    const onlySwitzerland = filterAndSortApplications([app1, app2], {
      search: '',
      country: 'Switzerland',
      eligibility: 'Eligible',
      fit: 'Strong',
      funding: 'CHF',
      status: 'Drafting',
      deadlineFilter: 'upcoming_30',
      sortBy: 'deadline',
      sortOrder: 'asc',
    });

    expect(onlySwitzerland.map((a) => a.id)).toEqual(['demo-app-eth']);
  });

  it('blocks marking an application Submitted without actual submission evidence', () => {
    expect(validateSubmissionTransition('Submitted', null)).toContain('confirmation reference');
    expect(
      validateSubmissionTransition('Submitted', { confirmationReference: 'REF-2026-88', submittedAt: '' })
    ).toContain('timestamp');
    expect(
      validateSubmissionTransition('Submitted', {
        confirmationReference: 'REF-2026-88',
        submittedAt: '2026-12-18T10:00:00Z',
      })
    ).toBeNull();
    expect(validateSubmissionTransition('Drafting', null)).toBeNull();
  });

  it('keeps an Accepted/Rejected outcome when "Closed" is saved again', () => {
    expect(mapV2StatusToLegacy('Closed', 'ACCEPTED')).toBe('ACCEPTED');
    expect(mapV2StatusToLegacy('Closed', 'REJECTED')).toBe('REJECTED');
    expect(mapV2StatusToLegacy('Closed', 'PLANNING')).toBe('WITHDRAWN');
    expect(mapV2StatusToLegacy('Submitted', 'PLANNING')).toBe('APPLIED');
  });

  it('round-trips submission evidence stored in record notes', () => {
    const note = buildSubmissionNote({ confirmationReference: 'PORTAL-2026-9041', submittedAt: '2026-12-18T10:00' });
    const notes = `Earlier note\n${note}`;
    expect(parseSubmissionEvidenceFromNotes(notes)).toEqual({
      confirmationReference: 'PORTAL-2026-9041',
      submittedAt: '2026-12-18T10:00',
    });

    const mapped = mapOpportunityToV2Application(
      makeOpp({ status: 'APPLIED', notes }),
      new Date('2026-12-18T00:00:00Z')
    );
    expect(mapped.submissionEvidence?.confirmationReference).toBe('PORTAL-2026-9041');
    expect(mapped.legacyNotes).toBe(notes);
  });
});
