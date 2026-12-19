import type { PrismaClient } from '@prisma/client';
import { AppError } from '../../middleware/errorHandler.js';
import { createTaskSchema, updateTaskSchema } from '../validators.js';
import { assertSafeExternalUrl, recordAuditEvent } from './security.service.js';

function startOfTodayUtc(now: Date): Date {
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
}

export async function listUserTasks(db: PrismaClient, userId: string) {
  return db.task.findMany({
    where: { userId },
    orderBy: [{ dueDate: 'asc' }, { createdAt: 'desc' }],
    include: {
      application: {
        select: { id: true, title: true, status: true },
      },
    },
  });
}

export async function createUserTask(
  db: PrismaClient,
  userId: string,
  rawInput: unknown,
  now: Date = new Date()
) {
  const parsed = createTaskSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new AppError(400, parsed.error.issues[0]?.message ?? 'Invalid task payload');
  }
  const input = parsed.data;
  if (input.supportingUrl) {
    assertSafeExternalUrl(input.supportingUrl);
  }

  let parsedDue: Date | null = null;
  if (input.dueDate) {
    parsedDue = new Date(input.dueDate);
    if (Number.isNaN(parsedDue.getTime())) {
      throw new AppError(400, 'Invalid due date.');
    }
    if (input.deadlineKind === 'Internal' && parsedDue < startOfTodayUtc(now)) {
      throw new AppError(400, 'Internal deadlines cannot be created in the past.');
    }
  }

  return db.$transaction(async (tx) => {
    // Enforce parent application existence AND same-owner authorization
    const parent = await tx.application.findFirst({
      where: { id: input.applicationId, userId },
    });
    if (!parent) {
      throw new AppError(404, 'Parent application not found for this account.');
    }

    const created = await tx.task.create({
      data: {
        userId,
        applicationId: parent.id,
        legacyTaskId: input.legacyTaskId ?? null,
        requirementType: input.requirementType,
        description: input.description,
        dueDate: parsedDue,
        deadlineKind: input.deadlineKind,
        status: input.status,
        priority: input.priority,
        ownerOrContact: input.ownerOrContact ?? null,
        supportingUrl: input.supportingUrl ?? null,
        notes: input.notes ?? null,
        remindersSuppressed: input.status === 'Completed' || input.status === 'Cancelled',
        completedAt: input.status === 'Completed' ? now : null,
        cancelledAt: input.status === 'Cancelled' ? now : null,
      },
    });

    await recordAuditEvent(tx, {
      userId,
      entityType: 'Task',
      entityId: created.id,
      action: 'CREATE',
      metadata: { applicationId: parent.id, deadlineKind: created.deadlineKind },
    });

    return created;
  });
}

export async function updateUserTask(
  db: PrismaClient,
  userId: string,
  taskId: string,
  rawInput: unknown,
  now: Date = new Date()
) {
  const parsed = updateTaskSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new AppError(400, parsed.error.issues[0]?.message ?? 'Invalid task update');
  }
  const input = parsed.data;
  if (input.supportingUrl) {
    assertSafeExternalUrl(input.supportingUrl);
  }

  return db.$transaction(async (tx) => {
    const existing = await tx.task.findFirst({
      where: { id: taskId, userId },
    });
    if (!existing) {
      throw new AppError(404, 'Task not found');
    }

    const nextStatus = input.status ?? existing.status;
    const isTerminal = nextStatus === 'Completed' || nextStatus === 'Cancelled';
    const wasTerminal = existing.status === 'Completed' || existing.status === 'Cancelled';

    const updated = await tx.task.update({
      where: { id: existing.id },
      data: {
        ...(input.requirementType !== undefined ? { requirementType: input.requirementType } : {}),
        ...(input.description !== undefined ? { description: input.description } : {}),
        ...(input.dueDate !== undefined
          ? { dueDate: input.dueDate ? new Date(input.dueDate) : null }
          : {}),
        ...(input.deadlineKind !== undefined ? { deadlineKind: input.deadlineKind } : {}),
        ...(input.priority !== undefined ? { priority: input.priority } : {}),
        ...(input.ownerOrContact !== undefined ? { ownerOrContact: input.ownerOrContact } : {}),
        ...(input.supportingUrl !== undefined ? { supportingUrl: input.supportingUrl } : {}),
        ...(input.notes !== undefined ? { notes: input.notes } : {}),
        status: nextStatus,
        remindersSuppressed: isTerminal,
        ...(nextStatus === 'Completed' ? { completedAt: existing.completedAt ?? now, cancelledAt: null } : {}),
        ...(nextStatus === 'Cancelled' ? { cancelledAt: existing.cancelledAt ?? now } : {}),
        ...(!isTerminal && wasTerminal ? { completedAt: null, cancelledAt: null } : {}),
      },
    });

    // Completing or cancelling suppresses pending task reminders without touching parent application status
    if (isTerminal) {
      await tx.reminderSchedule.updateMany({
        where: { userId, targetType: 'Task', targetId: existing.id, status: 'Scheduled' },
        data: { suppressed: true, status: 'Suppressed' },
      });
    } else if (wasTerminal && !isTerminal) {
      await tx.reminderSchedule.updateMany({
        where: { userId, targetType: 'Task', targetId: existing.id, status: 'Suppressed' },
        data: { suppressed: false, status: 'Scheduled' },
      });
    }

    await recordAuditEvent(tx, {
      userId,
      entityType: 'Task',
      entityId: existing.id,
      action: isTerminal ? `TASK_${nextStatus.toUpperCase()}` : 'TASK_UPDATED',
      metadata: { fromStatus: existing.status, toStatus: nextStatus },
    });

    return updated;
  });
}
