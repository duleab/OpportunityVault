import type { PrismaClient } from '@prisma/client';
import { AppError } from '../../middleware/errorHandler.js';
import {
  createApplicationSchema,
  updateApplicationStatusSchema,
} from '../validators.js';
import { assertSafeExternalUrl, recordAuditEvent } from './security.service.js';

export type V2DbClient = Pick<
  PrismaClient,
  '$transaction' | 'application' | 'applicationStatusHistory' | 'auditEvent'
>;

export async function listUserApplications(db: PrismaClient, userId: string) {
  return db.application.findMany({
    where: { userId },
    orderBy: [{ officialDeadline: 'asc' }, { updatedAt: 'desc' }],
    include: {
      tasks: true,
      approvals: true,
      statusHistory: { orderBy: { changedAt: 'desc' }, take: 20 },
    },
  });
}

export async function getUserApplicationById(
  db: PrismaClient,
  userId: string,
  applicationId: string
) {
  const app = await db.application.findFirst({
    where: { id: applicationId, userId },
    include: {
      tasks: true,
      approvals: true,
      statusHistory: { orderBy: { changedAt: 'desc' } },
    },
  });
  if (!app) {
    throw new AppError(404, 'Application not found');
  }
  return app;
}

export async function createUserApplication(
  db: PrismaClient,
  userId: string,
  rawInput: unknown
) {
  const parsed = createApplicationSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new AppError(400, parsed.error.issues[0]?.message ?? 'Invalid application payload');
  }
  const input = parsed.data;
  if (input.officialLink) {
    assertSafeExternalUrl(input.officialLink);
  }

  // Enforce per-user deduplication by officialCallKey + intake
  const existing = await db.application.findUnique({
    where: {
      userId_officialCallKey_intake: {
        userId,
        officialCallKey: input.officialCallKey,
        intake: input.intake,
      },
    },
  });
  if (existing) {
    throw new AppError(409, 'An application already exists for this official call and intake.');
  }

  return db.$transaction(async (tx) => {
    const created = await tx.application.create({
      data: {
        userId,
        opportunityId: input.opportunityId ?? null,
        legacyApplicationId: input.legacyApplicationId ?? null,
        officialCallKey: input.officialCallKey,
        intake: input.intake,
        title: input.title,
        institution: input.institution ?? null,
        country: input.country ?? null,
        eligibilityVerdict: input.eligibilityVerdict,
        researchFit: input.researchFit,
        status: 'Discovered',
        fundingSummary: input.fundingSummary ?? null,
        applicationFee: input.applicationFee ?? null,
        officialDeadline: input.officialDeadline ? new Date(input.officialDeadline) : null,
        sourceTimeZone: input.sourceTimeZone ?? null,
        sourceSpecifiedTime: input.sourceSpecifiedTime,
        officialLink: input.officialLink ?? null,
        notes: input.notes ?? null,
      },
    });

    await tx.applicationStatusHistory.create({
      data: {
        applicationId: created.id,
        userId,
        fromStatus: null,
        toStatus: 'Discovered',
        note: 'Initial V2 application record created',
      },
    });

    await recordAuditEvent(tx, {
      userId,
      entityType: 'Application',
      entityId: created.id,
      action: 'CREATE',
      metadata: { officialCallKey: created.officialCallKey, intake: created.intake },
    });

    return created;
  });
}

export async function updateUserApplicationStatus(
  db: PrismaClient,
  userId: string,
  applicationId: string,
  rawInput: unknown
) {
  const parsed = updateApplicationStatusSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new AppError(400, parsed.error.issues[0]?.message ?? 'Invalid status update');
  }
  const input = parsed.data;
  if (input.submissionPortalUrl) {
    assertSafeExternalUrl(input.submissionPortalUrl);
  }

  return db.$transaction(async (tx) => {
    const existing = await tx.application.findFirst({
      where: { id: applicationId, userId },
    });
    if (!existing) {
      throw new AppError(404, 'Application not found');
    }

    const updated = await tx.application.update({
      where: { id: existing.id },
      data: {
        status: input.status,
        ...(input.status === 'Submitted'
          ? {
              submissionConfirmed: true,
              submissionRef: input.submissionRef!.trim(),
              submittedAt: new Date(input.submittedAt!),
              submissionPortalUrl: input.submissionPortalUrl ?? existing.submissionPortalUrl,
            }
          : {}),
      },
    });

    await tx.applicationStatusHistory.create({
      data: {
        applicationId: existing.id,
        userId,
        fromStatus: existing.status,
        toStatus: input.status,
        note: input.note ?? `Transitioned from ${existing.status} to ${input.status}`,
      },
    });

    await recordAuditEvent(tx, {
      userId,
      entityType: 'Application',
      entityId: existing.id,
      action: 'STATUS_CHANGE',
      metadata: { from: existing.status, to: input.status },
    });

    return updated;
  });
}
