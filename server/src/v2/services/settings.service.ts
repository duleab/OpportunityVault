import type { PrismaClient } from '@prisma/client';
import { AppError } from '../../middleware/errorHandler.js';
import { reminderPreferencesSchema } from '../validators.js';
import { recordAuditEvent } from './security.service.js';

export async function getUserSettingsSnapshot(db: PrismaClient, userId: string) {
  const [settings, user, logs, runs, audits] = await Promise.all([
    db.integrationSetting.findUnique({ where: { userId } }),
    db.user.findUnique({ where: { id: userId }, select: { ntfyEnabled: true } }),
    db.notificationLog.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      take: 25,
      include: { reminderSchedule: { select: { targetType: true, targetId: true, scheduledFor: true } } },
    }),
    db.analysisRun.findMany({ where: { userId }, orderBy: { createdAt: 'desc' }, take: 25 }),
    db.auditEvent.findMany({ where: { userId }, orderBy: { createdAt: 'desc' }, take: 25 }),
  ]);

  const totalCost = runs.reduce((acc, r) => acc + (r.estimatedCostUsd ?? 0), 0);

  // No Telegram adapter exists yet, so an enabled flag is "Pending setup", never "Connected".
  const lastDelivered = logs.find((l) => l.channel === 'Telegram' && l.deliveryStatus === 'Delivered');
  const lastFailed = logs.find((l) => l.channel === 'Telegram' && l.deliveryStatus === 'Failed');

  return {
    telegram: {
      status: settings?.telegramEnabled ? 'Pending setup' : 'Not configured',
      deliveryHealth: 'Unknown',
      lastSuccessfulDeliveryAt: lastDelivered?.sentAt?.toISOString() ?? null,
      lastError: lastFailed?.errorDetail ?? null,
    },
    reminders: {
      timeZone: settings?.preferredTimeZone ?? 'Asia/Jakarta',
      taskReminderDays: settings ? (JSON.parse(settings.taskReminderDays) as number[]) : [10, 5, 3],
      applicationReminderDays: settings
        ? (JSON.parse(settings.applicationReminderDays) as number[])
        : [3, 0],
      suppressCompletedOrCancelled: settings?.suppressCompletedOrCancelled ?? true,
      notificationsEnabled: user?.ntfyEnabled ?? true,
    },
    aiUsage: {
      totalAnalyses: runs.length,
      estimatedSpendUsd: runs.length > 0 ? totalCost : null,
      monthlyLimitUsd: settings?.monthlyAiLimitUsd ?? null,
      alertsEnabled: true,
      failedRequests: runs
        .filter((r) => Boolean(r.errorMessage))
        .map((r) => ({
          id: r.id,
          provider: r.resolvedProvider ?? r.requestedProvider,
          timestamp: r.createdAt.toISOString(),
          error: r.errorMessage!,
        })),
    },
    notificationHistory: logs.map((l) => ({
      id: l.id,
      targetTitle: `${l.reminderSchedule.targetType} ${l.reminderSchedule.targetId}`,
      targetKind: (l.reminderSchedule.targetType === 'Task' ? 'Task' : 'Application') as 'Task' | 'Application',
      scheduledFor: l.reminderSchedule.scheduledFor.toISOString(),
      channel: l.channel,
      deliveryStatus: l.deliveryStatus,
      sentAt: l.sentAt?.toISOString() ?? null,
      errorDetail: l.errorDetail,
    })),
    migration: {
      // No importer is connected yet; a stored source ID alone is not a verified connection.
      googleSheetsStatus: 'Pending setup',
      readinessLabel: 'Master Google Sheet remains authoritative until staged rehearsal approval.',
      lastValidationSummary: null,
      lastSyncAt: settings?.googleSheetsLastSyncAt?.toISOString() ?? null,
    },
    auditHistory: audits.map((a) => ({
      id: a.id,
      timestamp: a.createdAt.toISOString(),
      event: `${a.entityType}:${a.action}`,
    })),
  };
}

export async function upsertUserReminderPreferences(
  db: PrismaClient,
  userId: string,
  rawInput: unknown
) {
  const parsed = reminderPreferencesSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new AppError(400, parsed.error.issues[0]?.message ?? 'Invalid reminder preferences');
  }
  const input = parsed.data;

  return db.$transaction(async (tx) => {
    const saved = await tx.integrationSetting.upsert({
      where: { userId },
      create: {
        userId,
        preferredTimeZone: input.timeZone,
        taskReminderDays: JSON.stringify(input.taskReminderDays),
        applicationReminderDays: JSON.stringify(input.applicationReminderDays),
        suppressCompletedOrCancelled: input.suppressCompletedOrCancelled,
      },
      update: {
        preferredTimeZone: input.timeZone,
        taskReminderDays: JSON.stringify(input.taskReminderDays),
        applicationReminderDays: JSON.stringify(input.applicationReminderDays),
        suppressCompletedOrCancelled: input.suppressCompletedOrCancelled,
      },
    });

    // The existing per-user notification switch is reused so V1 and V2 stay consistent.
    await tx.user.update({
      where: { id: userId },
      data: { ntfyEnabled: input.notificationsEnabled },
    });

    await recordAuditEvent(tx, {
      userId,
      entityType: 'IntegrationSetting',
      entityId: saved.id,
      action: 'UPDATE_REMINDER_PREFERENCES',
    });

    return input;
  });
}
