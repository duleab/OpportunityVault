import type { Prisma, PrismaClient } from '@prisma/client';
import { AppError } from '../../middleware/errorHandler.js';
import { createTaskSchema, updateTaskSchema } from '../validators.js';
import { assertSafeExternalUrl, recordAuditEvent } from './security.service.js';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

type TxClient = Prisma.TransactionClient;

/** Shape consumed by the client (`V2TaskRecord` in client/src/types/v2.types.ts). */
export interface SerializedTask {
  id: string;
  applicationId: string;
  opportunityTitle: string;
  requirementType: string;
  description: string;
  dueDate: string | null;
  deadlineKind: 'Official' | 'Internal';
  status: string;
  priority: string;
  ownerOrContact: string;
  supportingUrl: string | null;
  completedAt: string | null;
  cancelledAt: string | null;
  notes: string;
  remindersSuppressed: boolean;
  auditLog: { id: string; timestamp: string; action: string }[];
  isDemo: false;
}

interface TaskRow {
  id: string;
  applicationId: string;
  requirementType: string;
  description: string;
  dueDate: Date | null;
  deadlineKind: string;
  status: string;
  priority: string;
  ownerOrContact: string | null;
  supportingUrl: string | null;
  completedAt: Date | null;
  cancelledAt: Date | null;
  notes: string | null;
  remindersSuppressed: boolean;
  application?: { id: string; title: string; legacyApplicationId: string | null } | null;
}

export function serializeTask(
  task: TaskRow,
  auditLog: SerializedTask['auditLog'] = []
): SerializedTask {
  return {
    id: task.id,
    // Expose the legacy opportunity ID when present so existing /applications/:id links keep working.
    applicationId: task.application?.legacyApplicationId ?? task.application?.id ?? task.applicationId,
    opportunityTitle: task.application?.title ?? '',
    requirementType: task.requirementType,
    description: task.description,
    // Due dates are date-only targets; never add an invented time.
    dueDate: task.dueDate ? task.dueDate.toISOString().slice(0, 10) : null,
    deadlineKind: task.deadlineKind === 'Official' ? 'Official' : 'Internal',
    status: task.status,
    priority: task.priority,
    ownerOrContact: task.ownerOrContact ?? '',
    supportingUrl: task.supportingUrl,
    completedAt: task.completedAt ? task.completedAt.toISOString() : null,
    cancelledAt: task.cancelledAt ? task.cancelledAt.toISOString() : null,
    notes: task.notes ?? '',
    remindersSuppressed: task.remindersSuppressed,
    auditLog,
    isDemo: false,
  };
}

const APPLICATION_SELECT = { id: true, title: true, legacyApplicationId: true } as const;

function startOfTodayUtc(now: Date): Date {
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
}

function mapLegacyStatus(status: string): string {
  switch (status) {
    case 'PLANNING':
      return 'Drafting';
    case 'IN_PROGRESS':
      return 'Ready for Review';
    case 'APPLIED':
      return 'Submitted';
    case 'INTERVIEW':
      return 'Interview/Decision';
    case 'ACCEPTED':
    case 'REJECTED':
    case 'WITHDRAWN':
    case 'SKIPPED':
    case 'EXPIRED':
      return 'Closed';
    default:
      return 'Discovered';
  }
}

/**
 * Resolves a parent application for a task.
 * Accepts either a V2 application UUID or a legacy Opportunity ID. For a legacy ID,
 * reuses the linked V2 application or creates exactly one (keyed by legacyApplicationId),
 * always restricted to the authenticated owner.
 */
export async function resolveParentApplication(
  tx: TxClient,
  userId: string,
  applicationOrOpportunityId: string
) {
  if (UUID_RE.test(applicationOrOpportunityId)) {
    const byId = await tx.application.findFirst({
      where: { id: applicationOrOpportunityId, userId },
    });
    if (byId) return byId;
  }

  const linked = await tx.application.findFirst({
    where: { legacyApplicationId: applicationOrOpportunityId, userId },
  });
  if (linked) return linked;

  const opportunity = await tx.opportunity.findFirst({
    where: { id: applicationOrOpportunityId, userId },
  });
  if (!opportunity) {
    throw new AppError(404, 'Parent application not found for this account.');
  }

  let countries: string[] = [];
  try {
    countries = JSON.parse(opportunity.countries) as string[];
  } catch {
    countries = [];
  }

  const status = mapLegacyStatus(opportunity.status);
  const created = await tx.application.create({
    data: {
      userId,
      opportunityId: opportunity.id,
      legacyApplicationId: opportunity.id,
      officialCallKey: `legacy-opportunity::${opportunity.id}`,
      intake: 'default',
      title: opportunity.name,
      institution: opportunity.organization,
      country: countries.join(', ') || null,
      status,
      fundingSummary: opportunity.funding,
      applicationFee: opportunity.hasFee ? opportunity.feeAmount ?? 'Fee required' : null,
      officialDeadline: opportunity.deadline,
      officialLink: opportunity.applicationLink,
      submittedAt: opportunity.appliedAt,
    },
  });

  await tx.applicationStatusHistory.create({
    data: {
      applicationId: created.id,
      userId,
      fromStatus: null,
      toStatus: status,
      note: 'Linked from existing opportunity record when first task was created',
    },
  });

  await recordAuditEvent(tx, {
    userId,
    entityType: 'Application',
    entityId: created.id,
    action: 'LINK_LEGACY_OPPORTUNITY',
    metadata: { legacyOpportunityId: opportunity.id },
  });

  return created;
}

async function loadTaskAuditLogs(db: Pick<PrismaClient, 'auditEvent'>, userId: string, taskIds: string[]) {
  if (taskIds.length === 0) return new Map<string, SerializedTask['auditLog']>();
  const events = await db.auditEvent.findMany({
    where: { userId, entityType: 'Task', entityId: { in: taskIds } },
    orderBy: { createdAt: 'asc' },
  });
  const map = new Map<string, SerializedTask['auditLog']>();
  for (const ev of events) {
    const list = map.get(ev.entityId) ?? [];
    list.push({ id: ev.id, timestamp: ev.createdAt.toISOString(), action: ev.action });
    map.set(ev.entityId, list);
  }
  return map;
}

export async function listUserTasks(db: PrismaClient, userId: string): Promise<SerializedTask[]> {
  const tasks = await db.task.findMany({
    where: { userId },
    orderBy: [{ dueDate: 'asc' }, { createdAt: 'desc' }],
    include: { application: { select: APPLICATION_SELECT } },
  });
  const audits = await loadTaskAuditLogs(db, userId, tasks.map((t) => t.id));
  return tasks.map((t) => serializeTask(t, audits.get(t.id) ?? []));
}

export async function createUserTask(
  db: PrismaClient,
  userId: string,
  rawInput: unknown,
  now: Date = new Date()
): Promise<SerializedTask> {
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
    const parent = await resolveParentApplication(tx, userId, input.applicationId);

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
      include: { application: { select: APPLICATION_SELECT } },
    });

    await recordAuditEvent(tx, {
      userId,
      entityType: 'Task',
      entityId: created.id,
      action: 'CREATE',
      metadata: { applicationId: parent.id, deadlineKind: created.deadlineKind },
    });

    return serializeTask(created, [
      { id: `audit-${created.id}-create`, timestamp: now.toISOString(), action: 'CREATE' },
    ]);
  });
}

export async function updateUserTask(
  db: PrismaClient,
  userId: string,
  taskId: string,
  rawInput: unknown,
  now: Date = new Date()
): Promise<SerializedTask> {
  const parsed = updateTaskSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new AppError(400, parsed.error.issues[0]?.message ?? 'Invalid task update');
  }
  const input = parsed.data;
  if (input.supportingUrl) {
    assertSafeExternalUrl(input.supportingUrl);
  }

  const updated = await db.$transaction(async (tx) => {
    const existing = await tx.task.findFirst({
      where: { id: taskId, userId },
    });
    if (!existing) {
      throw new AppError(404, 'Task not found');
    }

    const nextStatus = input.status ?? existing.status;
    const isTerminal = nextStatus === 'Completed' || nextStatus === 'Cancelled';
    const wasTerminal = existing.status === 'Completed' || existing.status === 'Cancelled';

    const row = await tx.task.update({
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
      include: { application: { select: APPLICATION_SELECT } },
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
      action: isTerminal
        ? `TASK_${nextStatus.toUpperCase()}`
        : wasTerminal
          ? 'TASK_REOPENED'
          : 'TASK_UPDATED',
      metadata: { fromStatus: existing.status, toStatus: nextStatus },
    });

    return row;
  });

  // Read audit history after the transaction has committed.
  const audits = await loadTaskAuditLogs(db, userId, [updated.id]);
  return serializeTask(updated, audits.get(updated.id) ?? []);
}
