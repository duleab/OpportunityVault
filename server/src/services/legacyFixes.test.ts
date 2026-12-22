import { describe, expect, it } from 'vitest';
import { buildDeadlineTitle } from './deadline.service.js';
import { buildPrompt, getMasterExtractionPrompt } from './ai/prompt.js';
import { isValidAppStatus } from '../controllers/opportunity.controller.js';

describe('legacy V1 fixes', () => {
  it('only says "TODAY" when the deadline is actually today', () => {
    expect(buildDeadlineTitle('DAAD', 0)).toContain('TODAY');
    expect(buildDeadlineTitle('DAAD', 1)).toContain('TOMORROW');
    expect(buildDeadlineTitle('DAAD', 2)).toContain('2 days left');
    expect(buildDeadlineTitle('DAAD', 2)).not.toContain('TODAY');
    expect(buildDeadlineTitle('DAAD', 5)).toContain('Deadline Soon');
    expect(buildDeadlineTitle('DAAD', 30)).toContain('Upcoming');
  });

  it('builds the extraction prompt with the current date at call time', () => {
    const early = getMasterExtractionPrompt(new Date('2026-01-05T00:00:00Z'));
    const later = getMasterExtractionPrompt(new Date('2027-03-10T00:00:00Z'));
    expect(early).toContain('2026-01-05');
    expect(later).toContain('2027-03-10');
    expect(later).not.toContain('2026-01-05');
    expect(buildPrompt('RAW', new Date('2027-03-10T00:00:00Z')).endsWith('RAW')).toBe(true);
  });

  it('accepts only known application statuses', () => {
    expect(isValidAppStatus('APPLIED')).toBe(true);
    expect(isValidAppStatus('HACKED')).toBe(false);
    expect(isValidAppStatus(42)).toBe(false);
  });
});
