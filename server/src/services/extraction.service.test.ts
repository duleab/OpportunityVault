import { afterEach, describe, expect, it, vi } from 'vitest';
import { extractWithFallback, getExtractor, resolveProviderChain } from './extraction.service.js';

describe('extraction provider fallback opt-in (R4)', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('does not fall back to other providers when a preferred provider is set without opt-in', async () => {
    expect(resolveProviderChain('gemini')).toEqual(['gemini']);
    expect(resolveProviderChain('gemini', false)).toEqual(['gemini']);

    const gemini = getExtractor('gemini')!;
    const groq = getExtractor('groq')!;
    const geminiSpy = vi.spyOn(gemini, 'extract').mockRejectedValueOnce(new Error('Gemini rate limit'));
    const groqSpy = vi.spyOn(groq, 'extract').mockResolvedValueOnce([]);

    await expect(
      extractWithFallback('DAAD Scholarship text', 'gemini', undefined, { gemini: 'k1', groq: 'k2' })
    ).rejects.toThrow('Gemini rate limit');

    expect(geminiSpy).toHaveBeenCalledTimes(1);
    expect(groqSpy).not.toHaveBeenCalled();
  });

  it('falls back across configured providers when allowFallback is explicitly true', async () => {
    expect(resolveProviderChain('gemini', true)[0]).toBe('gemini');
    expect(resolveProviderChain('gemini', true).length).toBeGreaterThan(1);

    const gemini = getExtractor('gemini')!;
    const groq = getExtractor('groq')!;
    vi.spyOn(gemini, 'extract').mockRejectedValueOnce(new Error('Gemini unavailable'));
    vi.spyOn(groq, 'extract').mockResolvedValueOnce([
      {
        name: 'DAAD Research Grant',
        organization: 'DAAD',
        description: null,
        type: 'GRANT',
        level: 'PhD',
        field: null,
        countries: ['Germany'],
        isRemote: false,
        isOnline: false,
        deadline: null,
        startDate: null,
        duration: null,
        hasFee: false,
        feeAmount: null,
        funding: 'Fully funded',
        applicationLink: 'https://www.daad.de',
        websiteUrl: null,
        eligibility: null,
        requirements: [],
        languageReq: null,
        confidence: 0.9,
      },
    ]);

    const result = await extractWithFallback(
      'DAAD Research Grant',
      'gemini',
      undefined,
      { gemini: 'k1', groq: 'k2' },
      true
    );

    expect(result.provider).toBe('groq');
    expect(result.extractions[0]?.name).toBe('DAAD Research Grant');
  });

  it('keeps automatic fallback chain when no preferred provider is chosen', () => {
    const chain = resolveProviderChain(undefined);
    expect(chain.length).toBeGreaterThan(1);
  });
});
