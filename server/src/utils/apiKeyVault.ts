import { env } from '../config/env.js';
import { encryptSecretRecord, tryDecryptSecretRecord } from './secretCrypto.js';

/**
 * Key ring for user-supplied provider API keys (security risk R3).
 *
 * - New writes use API_KEYS_ENCRYPTION_SECRET when it is configured.
 * - Reads try that secret first, then fall back to JWT_REFRESH_SECRET so
 *   records written before this change keep working.
 * - If API_KEYS_ENCRYPTION_SECRET is not set, behaviour is unchanged.
 */
export function getApiKeySecrets(): { primary: string; fallbacks: string[] } {
  const primary = env.apiKeysEncryptionSecret || env.jwtRefreshSecret;
  const fallbacks = [env.jwtRefreshSecret].filter((s) => s && s !== primary);
  return { primary, fallbacks };
}

export interface ApiKeyReadResult {
  values: Record<string, string>;
  /** True when the stored record should be re-encrypted with the primary secret. */
  needsReencryption: boolean;
}

export function readUserApiKeysDetailed(stored: string | null | undefined): ApiKeyReadResult {
  if (!stored) return { values: {}, needsReencryption: false };
  const { primary, fallbacks } = getApiKeySecrets();

  // Legacy plaintext JSON records
  if (!stored.startsWith('enc:v1:')) {
    const values = tryDecryptSecretRecord(stored, primary) ?? {};
    return { values, needsReencryption: Object.keys(values).length > 0 };
  }

  const withPrimary = tryDecryptSecretRecord(stored, primary);
  if (withPrimary) return { values: withPrimary, needsReencryption: false };

  for (const secret of fallbacks) {
    const withFallback = tryDecryptSecretRecord(stored, secret);
    if (withFallback) return { values: withFallback, needsReencryption: true };
  }

  return { values: {}, needsReencryption: false };
}

export function readUserApiKeys(stored: string | null | undefined): Record<string, string> {
  return readUserApiKeysDetailed(stored).values;
}

export function writeUserApiKeys(values: Record<string, string>): string {
  return encryptSecretRecord(values, getApiKeySecrets().primary);
}
