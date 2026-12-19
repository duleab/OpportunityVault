import crypto from 'crypto';
import net from 'net';
import type { PrismaClient } from '@prisma/client';
import { AppError } from '../../middleware/errorHandler.js';

/**
 * Computes a deterministic SHA-256 digest for storing refresh tokens safely (R2).
 */
export function hashTokenDigest(rawToken: string): string {
  return crypto.createHash('sha256').update(rawToken).digest('hex');
}

/**
 * Validates external URLs against SSRF targets (localhost, private ranges, link-local metadata).
 */
export function assertSafeExternalUrl(rawUrl: string): URL {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throw new AppError(400, 'Invalid URL format.');
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    throw new AppError(400, 'Only http and https URLs are permitted.');
  }

  const host = parsed.hostname.toLowerCase();
  if (
    host === 'localhost' ||
    host.endsWith('.local') ||
    host === 'metadata.google.internal' ||
    host === '169.254.169.254'
  ) {
    throw new AppError(400, 'Target URL host is blocked for security reasons.');
  }

  const ipVersion = net.isIP(host);
  if (ipVersion === 4) {
    const [a, b] = host.split('.').map(Number);
    const isPrivate =
      a === 10 ||
      a === 127 ||
      a === 0 ||
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168);
    if (isPrivate) {
      throw new AppError(400, 'Private network IP addresses are not allowed.');
    }
  } else if (ipVersion === 6 && (host === '::1' || host.startsWith('fe80:') || host.startsWith('fc') || host.startsWith('fd'))) {
    throw new AppError(400, 'Private IPv6 addresses are not allowed.');
  }

  return parsed;
}

/**
 * Enforces the AI Evidence Rule:
 * EnglishScore must never be converted automatically into IELTS, TOEFL, or C1.
 */
export function assertValidLanguageEvidence(testName: string, claimedCefr?: string): void {
  const lower = testName.trim().toLowerCase();
  if (lower.includes('englishscore') && claimedCefr?.trim()) {
    const upper = claimedCefr.trim().toUpperCase();
    if (upper === 'C1' || upper === 'C2' || upper.includes('IELTS') || upper.includes('TOEFL')) {
      throw new AppError(
        400,
        'EnglishScore cannot be converted automatically into IELTS, TOEFL, or C1 certification.'
      );
    }
  }
}

export async function recordAuditEvent(
  tx: Pick<PrismaClient, 'auditEvent'>,
  params: {
    userId: string;
    entityType: string;
    entityId: string;
    action: string;
    metadata?: Record<string, unknown>;
  }
): Promise<void> {
  await tx.auditEvent.create({
    data: {
      userId: params.userId,
      entityType: params.entityType,
      entityId: params.entityId,
      action: params.action,
      metadataJson: JSON.stringify(params.metadata ?? {}),
    },
  });
}
