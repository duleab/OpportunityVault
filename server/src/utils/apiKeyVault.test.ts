import { afterEach, describe, expect, it, vi } from 'vitest';
import { env } from '../config/env.js';
import { encryptSecretRecord } from './secretCrypto.js';
import { readUserApiKeysDetailed, writeUserApiKeys } from './apiKeyVault.js';
import { hashTokenDigest } from './tokenDigest.js';

const originalApiSecret = env.apiKeysEncryptionSecret;
const originalRefreshSecret = env.jwtRefreshSecret;

afterEach(() => {
  env.apiKeysEncryptionSecret = originalApiSecret;
  env.jwtRefreshSecret = originalRefreshSecret;
  vi.restoreAllMocks();
});

describe('apiKeyVault (R3) and token digests (R2)', () => {
  it('keeps working exactly as before when no dedicated secret is configured', () => {
    env.apiKeysEncryptionSecret = '';
    env.jwtRefreshSecret = 'refresh-secret-that-is-long-enough-123456';
    const stored = writeUserApiKeys({ groq: 'gsk-1' });
    expect(readUserApiKeysDetailed(stored)).toEqual({ values: { groq: 'gsk-1' }, needsReencryption: false });
  });

  it('reads old records via the fallback secret and flags them for re-encryption', () => {
    env.jwtRefreshSecret = 'refresh-secret-that-is-long-enough-123456';
    const legacyStored = encryptSecretRecord({ gemini: 'AIza-old' }, env.jwtRefreshSecret);

    env.apiKeysEncryptionSecret = 'dedicated-api-key-secret-that-is-long-987654';
    const read = readUserApiKeysDetailed(legacyStored);
    expect(read.values).toEqual({ gemini: 'AIza-old' });
    expect(read.needsReencryption).toBe(true);

    const reencrypted = writeUserApiKeys(read.values);
    expect(readUserApiKeysDetailed(reencrypted)).toEqual({ values: { gemini: 'AIza-old' }, needsReencryption: false });
  });

  it('flags legacy plaintext records for encryption and never returns keys for an unknown secret', () => {
    env.apiKeysEncryptionSecret = '';
    env.jwtRefreshSecret = 'refresh-secret-that-is-long-enough-123456';
    expect(readUserApiKeysDetailed('{"groq":"plain"}')).toEqual({ values: { groq: 'plain' }, needsReencryption: true });

    const foreign = encryptSecretRecord({ groq: 'x' }, 'some-other-unrelated-secret-value-000000');
    expect(readUserApiKeysDetailed(foreign)).toEqual({ values: {}, needsReencryption: false });
  });

  it('stores refresh tokens as irreversible SHA-256 digests', () => {
    const raw = 'a'.repeat(80);
    const digest = hashTokenDigest(raw);
    expect(digest).toHaveLength(64);
    expect(digest).not.toBe(raw);
    expect(hashTokenDigest(raw)).toBe(digest);
  });
});
