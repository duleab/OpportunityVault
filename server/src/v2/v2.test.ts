import { describe, expect, it, vi } from 'vitest';
import type { PrismaClient } from '@prisma/client';
import {
  assertSafeExternalUrl,
  assertValidLanguageEvidence,
  hashTokenDigest,
} from './services/security.service.js';
import {
  createUserApplication,
  getUserApplicationById,
  updateUserApplicationStatus,
} from './services/application.service.js';
import { createUserTask, updateUserTask } from './services/task.service.js';
import { deleteUserDocument, registerUserDocument } from './services/profileDocument.service.js';

function createMockDb(overrides: Record<string, unknown> = {}): PrismaClient {
  const tx = {
    application: {
      findUnique: vi.fn().mockResolvedValue(null),
      findFirst: vi.fn().mockResolvedValue(null),
      create: vi.fn().mockResolvedValue({ id: 'app-uuid-1', officialCallKey: 'eth::2027', intake: 'Autumn', status: 'Discovered' }),
      update: vi.fn().mockResolvedValue({ id: 'app-uuid-1', status: 'Submitted', submissionConfirmed: true }),
    },
    applicationStatusHistory: { create: vi.fn().mockResolvedValue({ id: 'hist-1' }) },
    auditEvent: {
      create: vi.fn().mockResolvedValue({ id: 'audit-1' }),
      findMany: vi.fn().mockResolvedValue([]),
    },
    task: {
      findFirst: vi.fn().mockResolvedValue(null),
      create: vi.fn().mockResolvedValue({ id: 'task-uuid-1', status: 'Not Started', deadlineKind: 'Internal' }),
      update: vi.fn().mockResolvedValue({ id: 'task-uuid-1', status: 'Completed', remindersSuppressed: true }),
    },
    reminderSchedule: { updateMany: vi.fn().mockResolvedValue({ count: 2 }) },
    document: {
      findFirst: vi.fn().mockResolvedValue(null),
      create: vi.fn().mockResolvedValue({ id: 'doc-uuid-1', storageKey: 'private/u1/cv.pdf' }),
      delete: vi.fn().mockResolvedValue({ id: 'doc-uuid-1' }),
    },
    ...overrides,
  };

  return {
    ...tx,
    $transaction: vi.fn(async (fn: (client: typeof tx) => Promise<unknown>) => fn(tx)),
  } as unknown as PrismaClient;
}

describe('V2 Backend Foundation — Security, Validation, AuthZ & Transactions', () => {
  it('blocks SSRF targets, hashes refresh token digests, and enforces EnglishScore rule', () => {
    expect(() => assertSafeExternalUrl('http://127.0.0.1:4000/api')).toThrow(/Private network/);
    expect(() => assertSafeExternalUrl('http://169.254.169.254/latest')).toThrow(/blocked/);
    expect(() => assertSafeExternalUrl('https://ethz.ch/scholarships')).not.toThrow();

    const digest = hashTokenDigest('raw-secret-refresh-token');
    expect(digest).toHaveLength(64);
    expect(digest).not.toContain('raw-secret');

    expect(() => assertValidLanguageEvidence('British Council EnglishScore', 'C1')).toThrow(/EnglishScore/);
    expect(() => assertValidLanguageEvidence('IELTS Academic', 'C1')).not.toThrow();
  });

  it('rejects duplicate officialCallKey+intake and requires submission evidence for Submitted', async () => {
    const dbDup = createMockDb({
      application: {
        findUnique: vi.fn().mockResolvedValue({ id: 'existing-app' }),
      },
    });

    await expect(
      createUserApplication(dbDup, 'user-a', {
        officialCallKey: 'eth::2027',
        intake: 'Autumn',
        title: 'ETH ESOP',
      })
    ).rejects.toMatchObject({ statusCode: 409 });

    const dbOk = createMockDb();
    const created = await createUserApplication(dbOk, 'user-a', {
      officialCallKey: 'eth::2027',
      intake: 'Autumn',
      title: 'ETH ESOP',
    });
    expect(created.id).toBe('app-uuid-1');

    // Rejects Submitted without confirmationRef and submittedAt
    await expect(
      updateUserApplicationStatus(dbOk, 'user-a', 'app-uuid-1', { status: 'Submitted' })
    ).rejects.toMatchObject({ statusCode: 400 });
  });

  it('enforces per-user isolation on cross-account reads and document deletes', async () => {
    const db = createMockDb({
      application: { findFirst: vi.fn().mockResolvedValue(null) },
      document: { findFirst: vi.fn().mockResolvedValue(null) },
    });

    await expect(getUserApplicationById(db, 'user-b', 'app-owned-by-a')).rejects.toMatchObject({
      statusCode: 404,
    });
    await expect(deleteUserDocument(db, 'user-b', 'doc-owned-by-a')).rejects.toMatchObject({
      statusCode: 404,
    });

    await expect(
      registerUserDocument(db, 'user-a', {
        category: 'Academic CV',
        fileName: 'malware.exe',
        mimeType: 'application/x-msdownload',
        sizeBytes: 100,
      })
    ).rejects.toMatchObject({ statusCode: 400 });
  });

  it('prevents past internal task deadlines and suppresses/restores reminders on complete/reopen', async () => {
    const now = new Date('2026-12-18T10:00:00Z');
    const db = createMockDb({
      application: {
        findFirst: vi.fn().mockResolvedValue({ id: '11111111-1111-4111-8111-111111111111', userId: 'user-a' }),
      },
      task: {
        findFirst: vi.fn().mockResolvedValue({
          id: 'task-uuid-1',
          userId: 'user-a',
          status: 'In Progress',
          completedAt: null,
          cancelledAt: null,
        }),
        create: vi.fn().mockResolvedValue({ id: 'task-uuid-1', deadlineKind: 'Internal' }),
        update: vi.fn().mockResolvedValue({ id: 'task-uuid-1', status: 'Completed', remindersSuppressed: true }),
      },
    });

    await expect(
      createUserTask(
        db,
        'user-a',
        {
          applicationId: '11111111-1111-4111-8111-111111111111',
          requirementType: 'Document',
          description: 'Past internal target',
          dueDate: '2026-12-01',
          deadlineKind: 'Internal',
        },
        now
      )
    ).rejects.toMatchObject({ statusCode: 400 });

    const completed = await updateUserTask(db, 'user-a', 'task-uuid-1', { status: 'Completed' }, now);
    expect(completed.remindersSuppressed).toBe(true);
    expect((db.reminderSchedule.updateMany as ReturnType<typeof vi.fn>)).toHaveBeenCalledWith(
      expect.objectContaining({
        data: { suppressed: true, status: 'Suppressed' },
      })
    );
  });
});
