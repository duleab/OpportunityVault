import { describe, expect, it } from 'vitest';
import {
  buildCalendarEvents,
  DEFAULT_USER_TIMEZONE,
  parsePreservedDeadline,
} from './calendarUtils';
import { DEMO_TASKS } from './taskUtils';
import type { Opportunity } from '../types/opportunity.types';

describe('calendarUtils', () => {
  const now = new Date('2026-12-18T02:00:00Z'); // 09:00 Asia/Jakarta

  it('preserves date-only deadlines without inventing a 23:59 timestamp', () => {
    const parsed = parsePreservedDeadline('2027-01-15', 'Europe/Zurich', false, DEFAULT_USER_TIMEZONE, now);
    expect(parsed).not.toBeNull();
    expect(parsed!.sourceSpecifiedTime).toBe(false);
    expect(parsed!.sourceTime).toBeNull();
    expect(parsed!.utcEquivalent).toBeNull();
    expect(parsed!.localFormatted).toContain('time not stated');
  });

  it('converts exact timestamps to Asia/Jakarta while preserving source time & UTC equivalent', () => {
    const parsed = parsePreservedDeadline(
      '2027-01-15T16:00:00Z',
      'UTC',
      true,
      'Asia/Jakarta',
      now
    );
    expect(parsed).not.toBeNull();
    expect(parsed!.sourceSpecifiedTime).toBe(true);
    expect(parsed!.utcEquivalent).toBe('2027-01-15T16:00:00.000Z');
    expect(parsed!.localDateKey).toBe('2027-01-15');
    expect(parsed!.localFormatted).toContain('23:00');
  });

  it('keeps deadline reminders and task reminders distinct and separates expired events', () => {
    const expiredOpp: Opportunity = {
      id: 'exp-1',
      userId: 'u1',
      name: 'Expired Call',
      organization: 'Old Uni',
      description: null,
      type: 'SCHOLARSHIP',
      level: null,
      field: null,
      countries: [],
      isRemote: false,
      isOnline: false,
      deadline: '2026-12-01',
      startDate: null,
      duration: null,
      hasFee: false,
      feeAmount: null,
      funding: null,
      applicationLink: null,
      sourceUrl: null,
      websiteUrl: null,
      eligibility: null,
      requirements: [],
      languageReq: null,
      isUrgent: false,
      urgencyLevel: 'expired',
      urgency: { level: 'expired', daysLeft: -17, label: 'Expired', color: '', isUrgent: false },
      status: 'EXPIRED',
      appliedAt: null,
      rejectedReason: null,
      notes: null,
      rawText: '',
      aiExtractedData: {},
      notificationsSent: [],
      lastNotifiedAt: null,
      createdAt: '2026-11-01T00:00:00Z',
      updatedAt: '2026-12-02T00:00:00Z',
    };

    const events = buildCalendarEvents([expiredOpp], DEMO_TASKS, DEFAULT_USER_TIMEZONE, now);
    const expiredEvents = events.filter((e) => e.applicationId === 'exp-1');
    expect(expiredEvents.length).toBe(1);
    expect(expiredEvents[0].isExpired).toBe(true);

    expect(events.some((e) => e.category === 'task_reminder')).toBe(true);
    expect(events.some((e) => e.category === 'completed_task')).toBe(true);
  });
});
