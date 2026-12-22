import crypto from 'crypto';

/**
 * SHA-256 digest used to store refresh tokens at rest.
 * A database read no longer reveals usable session tokens.
 */
export function hashTokenDigest(rawToken: string): string {
  return crypto.createHash('sha256').update(rawToken).digest('hex');
}
