import { describe, expect, it, vi } from 'vitest';
import type { PrismaClient } from '@prisma/client';
import { resolveParentApplication, serializeTask } from './services/task.service.js';
import { getUserSettingsSnapshot } from './services/settings.service.js';
import { serializeDocument, serializeProfile, upsertUserProfile } from './services/profileDocument.service.js';

describe('V2 API ↔ client contract alignment', () => {
  it('links a task to an existing opportunity by creating exactly one owned V2 application', async () => {
    const created = { id: '22222222-2222-4222-8222-222222222222' };
    const tx = {
      application: {
        findFirst: vi.fn().mockResolvedValue(null),
        create: vi.fn().mockResolvedValue(created),
      },
      opportunity: {
        findFirst: vi.fn().mockResolvedValue({
          id: 'cuid-opp-1',
          name: 'DAAD Research Grant',
          organization: 'DAAD',
          countries: '["Germany"]',
          status: 'PLANNING',
          funding: 'EUR 1,300/month',
          hasFee: false,
          feeAmount: null,
          deadline: null,
          applicationLink: null,
          appliedAt: null,
        }),
      },
      applicationStatusHistory: { create: vi.fn().mockResolvedValue({}) },
      auditEvent: { create: vi.fn().mockResolvedValue({}) },
    };

    const parent = await resolveParentApplication(tx as never, 'user-a', 'cuid-opp-1');
    expect(parent).toBe(created);
    expect(tx.opportunity.findFirst).toHaveBeenCalledWith({ where: { id: 'cuid-opp-1', userId: 'user-a' } });
    expect(tx.application.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          userId: 'user-a',
          legacyApplicationId: 'cuid-opp-1',
          officialCallKey: 'legacy-opportunity::cuid-opp-1',
          status: 'Drafting',
        }),
      })
    );
  });

  it("rejects a parent the user doesn't own", async () => {
    const tx = {
      application: { findFirst: vi.fn().mockResolvedValue(null) },
      opportunity: { findFirst: vi.fn().mockResolvedValue(null) },
    };
    await expect(resolveParentApplication(tx as never, 'user-b', 'cuid-opp-of-user-a')).rejects.toMatchObject({
      statusCode: 404,
    });
  });

  it('serializes tasks with date-only due dates and the legacy application ID', () => {
    const out = serializeTask({
      id: 't1',
      applicationId: 'app-uuid',
      requirementType: 'Recommendation',
      description: 'Ask referee',
      dueDate: new Date('2027-01-05T00:00:00.000Z'),
      deadlineKind: 'Internal',
      status: 'Not Started',
      priority: 'High',
      ownerOrContact: null,
      supportingUrl: null,
      completedAt: null,
      cancelledAt: null,
      notes: null,
      remindersSuppressed: false,
      application: { id: 'app-uuid', title: 'DAAD', legacyApplicationId: 'cuid-opp-1' },
    });
    expect(out.dueDate).toBe('2027-01-05');
    expect(out.applicationId).toBe('cuid-opp-1');
    expect(out.opportunityTitle).toBe('DAAD');
    expect(out.isDemo).toBe(false);
  });

  it('never reports untested integrations as Connected', async () => {
    const db = {
      integrationSetting: {
        findUnique: vi.fn().mockResolvedValue({
          telegramEnabled: true,
          googleSheetsSourceId: 'sheet-123',
          preferredTimeZone: 'Asia/Jakarta',
          taskReminderDays: '[10,5,3]',
          applicationReminderDays: '[3,0]',
          suppressCompletedOrCancelled: true,
          monthlyAiLimitUsd: null,
          googleSheetsLastSyncAt: null,
        }),
      },
      user: { findUnique: vi.fn().mockResolvedValue({ ntfyEnabled: false }) },
      notificationLog: { findMany: vi.fn().mockResolvedValue([]) },
      analysisRun: { findMany: vi.fn().mockResolvedValue([]) },
      auditEvent: { findMany: vi.fn().mockResolvedValue([]) },
    } as unknown as PrismaClient;

    const snap = await getUserSettingsSnapshot(db, 'user-a');
    expect(snap.telegram.status).toBe('Pending setup');
    expect(snap.migration.googleSheetsStatus).toBe('Pending setup');
    expect(snap.reminders.notificationsEnabled).toBe(false);
  });

  it('returns the Academic Profile in the client shape and encrypts contact details at rest', async () => {
    let storedContact: string | null = null;
    const profileRow = {
      id: '33333333-3333-4333-8333-333333333333',
      userId: 'user-a',
      fullName: 'Amina',
      nationality: 'Ethiopian',
      residenceCountry: 'Indonesia',
      contactDetailsEncrypted: null as string | null,
      preferredTimeZone: 'Asia/Jakarta',
      researchInterests: '["Remote sensing"]',
      technicalSkills: '[]',
      programmingLanguages: '["Python"]',
      experienceSummary: '',
      portfolioLinks: '[]',
      referencesJson: '[]',
      aiDocumentSharingAuthorized: false,
      confirmedForReuse: true,
      profileVersion: 1,
      createdAt: new Date(),
      updatedAt: new Date('2026-12-21T00:00:00Z'),
      educations: [],
      publications: [],
      languageEvidences: [],
    };

    const tx = {
      profile: {
        findUnique: vi.fn().mockResolvedValue(null),
        upsert: vi.fn().mockImplementation(({ create }) => {
          storedContact = create.contactDetailsEncrypted;
          return { ...profileRow, contactDetailsEncrypted: storedContact };
        }),
      },
      education: { create: vi.fn().mockResolvedValue({ id: 'e1' }), deleteMany: vi.fn() },
      publication: { create: vi.fn(), deleteMany: vi.fn() },
      languageEvidence: { create: vi.fn().mockResolvedValue({ id: 'l1' }), deleteMany: vi.fn() },
      auditEvent: { create: vi.fn() },
    };
    const db = {
      $transaction: vi.fn(async (fn: (c: typeof tx) => unknown) => fn(tx)),
      profile: {
        findUnique: vi.fn().mockImplementation(() => ({ ...profileRow, contactDetailsEncrypted: storedContact })),
      },
    } as unknown as PrismaClient;

    const saved = await upsertUserProfile(db, 'user-a', {
      personal: { fullName: 'Amina', contactDetails: '+62 812 0000 0000' },
      education: [{ institution: 'IPB University', degree: 'MSc' }, { institution: '' }],
      research: { portfolioLinks: ['', 'https://github.com/example'] },
      languages: [{ testName: 'IELTS Academic', score: '7.5', cefrLevel: 'C1' }],
    });

    expect(storedContact).toMatch(/^enc:v1:/);
    expect(storedContact).not.toContain('+62');
    expect(saved.personal.contactDetails).toBe('+62 812 0000 0000');
    expect(tx.education.create).toHaveBeenCalledTimes(1); // blank row dropped
    expect(saved.research.researchInterests).toEqual(['Remote sensing']);

    const direct = serializeProfile({ ...profileRow, contactDetailsEncrypted: storedContact });
    expect(direct.updatedAt).toBe('2026-12-21T00:00:00.000Z');
  });

  it('rejects EnglishScore being saved as a C1 certificate', async () => {
    const db = { $transaction: vi.fn() } as unknown as PrismaClient;
    await expect(
      upsertUserProfile(db, 'user-a', {
        personal: {},
        research: {},
        languages: [{ testName: 'EnglishScore', cefrLevel: 'C1' }],
      })
    ).rejects.toMatchObject({ statusCode: 400 });
  });

  it('serializes document metadata without public URLs', () => {
    const doc = serializeDocument({
      id: 'd1',
      userId: 'user-a',
      category: 'Academic CV',
      fileName: 'cv.pdf',
      mimeType: 'application/pdf',
      sizeBytes: 1000,
      storageKey: 'private/user-a/1-cv.pdf',
      sha256Checksum: null,
      evidenceTier: 'Uploaded supporting document',
      aiTransmissionAuthorized: false,
      version: 2,
      createdAt: new Date('2026-12-01T00:00:00Z'),
      updatedAt: new Date('2026-12-02T00:00:00Z'),
    });
    expect(doc.currentVersion).toBe(2);
    expect(doc.persisted).toBe(true);
    expect(JSON.stringify(doc)).not.toMatch(/https?:\/\//);
  });
});
