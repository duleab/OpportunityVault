import { describe, expect, it } from 'vitest';
import { getProviderTestPlan } from './providerTestPlan';

describe('getProviderTestPlan', () => {
  it('saves a newly entered key before testing the provider', () => {
    expect(getProviderTestPlan('groq', { groq: '  new-key  ' }, false)).toEqual({
      canTest: true,
      keyToSave: 'new-key',
    });
  });

  it('tests immediately when a key is already configured', () => {
    expect(getProviderTestPlan('groq', {}, true)).toEqual({ canTest: true });
  });

  it('lets the server check for a configured global key', () => {
    expect(getProviderTestPlan('groq', {}, false)).toEqual({ canTest: true });
  });

  it('saves only Cloudflare credentials before its direct test', () => {
    expect(getProviderTestPlan('cloudflare', { cloudflare: ' token ', cloudflareAccountId: ' account ', groq: 'do-not-save' }, false)).toEqual({
      canTest: true, keyToSave: 'token', additionalKeysToSave: { cloudflareAccountId: 'account' },
    });
  });

  it('can update just the Cloudflare account ID when a token is already stored', () => {
    expect(getProviderTestPlan('cloudflare', { cloudflareAccountId: ' account ' }, true)).toEqual({
      canTest: true, additionalKeysToSave: { cloudflareAccountId: 'account' },
    });
  });
});
