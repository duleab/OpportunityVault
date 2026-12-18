import { describe, expect, it, vi, afterEach } from 'vitest';
import {
  AnalyzerServiceError,
  createInitialAnalysisStages,
  getDemoAnalyzerSample,
  submitAnalysisRun,
  validateAnalyzerInput,
} from './analyzerService';
import * as api from './api';

afterEach(() => {
  vi.restoreAllMocks();
});

describe('analyzerService', () => {
  it('validates empty inputs and malformed URLs', () => {
    expect(validateAnalyzerInput({ url: '', announcementText: '', file: null })).toContain('Provide');
    expect(validateAnalyzerInput({ url: 'ftp://bad.edu', announcementText: '', file: null })).toContain('http');
    expect(validateAnalyzerInput({ url: 'not a url', announcementText: '', file: null })).toContain('valid');
    expect(validateAnalyzerInput({ url: 'https://eth.ch/call', announcementText: '', file: null })).toBeNull();
  });

  it('never marks stages as confirmed before backend confirmation', () => {
    const stages = createInitialAnalysisStages(true);
    expect(stages).toHaveLength(6);
    expect(stages[0].status).toBe('in_progress');
    expect(stages.every((s) => s.confirmedByBackend === false)).toBe(true);
    expect(stages.some((s) => s.status === 'completed')).toBe(false);
  });

  it('reports ENDPOINT_UNAVAILABLE cleanly instead of simulating verification when /v2/analyze returns 404', async () => {
    vi.spyOn(api, 'authenticatedFetch').mockResolvedValue(new Response(null, { status: 404 }));

    await expect(
      submitAnalysisRun('token', {
        url: 'https://example.edu/call',
        announcementText: '',
        provider: 'Automatic',
        depth: 'Standard',
      })
    ).rejects.toMatchObject({
      name: 'AnalyzerServiceError',
      code: 'ENDPOINT_UNAVAILABLE',
    } satisfies Partial<AnalyzerServiceError>);
  });

  it('labels every demo verdict fixture explicitly with isDemo = true', () => {
    for (const verdict of ['Eligible', 'Conditionally Eligible', 'Not Eligible', 'Expired', 'Unverified'] as const) {
      const sample = getDemoAnalyzerSample(verdict);
      expect(sample.isDemo).toBe(true);
      expect(sample.verdict).toBe(verdict);
    }
  });
});
