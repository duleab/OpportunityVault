import { describe, expect, it } from 'vitest';
import { parseSaveExtractedPayload } from './extractSaveValidator.js';

describe('extractSaveValidator (R5)', () => {
  it('accepts valid extracted payload and strips unknown injection fields', () => {
    const parsed = parseSaveExtractedPayload({
      extracted: {
        name: 'Chevening Scholarship',
        organization: 'FCDO',
        type: 'SCHOLARSHIP',
        countries: ['United Kingdom'],
        applicationLink: 'https://www.chevening.org/apply',
        userId: 'attacker-id',
        id: 'forced-id',
      },
      rawText: 'Chevening Scholarship full announcement text',
      userEdits: {
        status: 'PLANNING',
        userId: 'attacker-id',
      },
    });

    expect(parsed.extracted.name).toBe('Chevening Scholarship');
    expect((parsed.extracted as unknown as Record<string, unknown>).userId).toBeUndefined();
    expect((parsed.extracted as unknown as Record<string, unknown>).id).toBeUndefined();
    expect(parsed.userEdits?.status).toBe('PLANNING');
    expect(parsed.userEdits?.userId).toBeUndefined();
  });

  it('rejects missing extracted.name, javascript: URLs, or invalid AppStatus', () => {
    expect(() =>
      parseSaveExtractedPayload({
        extracted: { name: '   ' },
        rawText: 'Some text',
      })
    ).toThrow();

    expect(() =>
      parseSaveExtractedPayload({
        extracted: { name: 'Fellowship', applicationLink: 'javascript:alert(1)' },
        rawText: 'Some text',
      })
    ).toThrow();

    expect(() =>
      parseSaveExtractedPayload({
        extracted: { name: 'Fellowship' },
        rawText: 'Some text',
        userEdits: { status: 'NOT_A_REAL_STATUS' },
      })
    ).toThrow();
  });
});
