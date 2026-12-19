import { differenceInCalendarDays } from 'date-fns';
import type { TaskPriority, TaskStatus, V2TaskRecord } from '../types/v2.types';

export interface TaskFilterCriteria {
  search: string;
  applicationId: string;
  priority: string;
  status: string;
  dueFilter: '' | 'due_soon' | 'overdue' | 'official' | 'internal';
}

export function isTaskActive(task: V2TaskRecord): boolean {
  return task.status !== 'Completed' && task.status !== 'Cancelled';
}

export function isTaskOverdue(task: V2TaskRecord, now: Date = new Date()): boolean {
  if (!isTaskActive(task) || !task.dueDate) return false;
  const due = new Date(task.dueDate);
  if (Number.isNaN(due.getTime())) return false;
  return differenceInCalendarDays(due, now) < 0;
}

export function isTaskDueSoon(task: V2TaskRecord, now: Date = new Date(), windowDays = 7): boolean {
  if (!isTaskActive(task) || !task.dueDate) return false;
  const due = new Date(task.dueDate);
  if (Number.isNaN(due.getTime())) return false;
  const diff = differenceInCalendarDays(due, now);
  return diff >= 0 && diff <= windowDays;
}

export function computeTaskSummary(tasks: V2TaskRecord[], now: Date = new Date()) {
  return {
    totalActive: tasks.filter(isTaskActive).length,
    dueSoon: tasks.filter((t) => isTaskDueSoon(t, now)).length,
    overdue: tasks.filter((t) => isTaskOverdue(t, now)).length,
    completed: tasks.filter((t) => t.status === 'Completed').length,
  };
}

export function filterTasks(
  tasks: V2TaskRecord[],
  filters: TaskFilterCriteria,
  now: Date = new Date()
): V2TaskRecord[] {
  const q = filters.search.trim().toLowerCase();
  return tasks.filter((task) => {
    if (
      q &&
      !task.description.toLowerCase().includes(q) &&
      !task.opportunityTitle.toLowerCase().includes(q) &&
      !task.requirementType.toLowerCase().includes(q)
    ) {
      return false;
    }
    if (filters.applicationId && task.applicationId !== filters.applicationId) return false;
    if (filters.priority && task.priority !== filters.priority) return false;
    if (filters.status && task.status !== filters.status) return false;

    if (filters.dueFilter === 'due_soon' && !isTaskDueSoon(task, now)) return false;
    if (filters.dueFilter === 'overdue' && !isTaskOverdue(task, now)) return false;
    if (filters.dueFilter === 'official' && task.deadlineKind !== 'Official') return false;
    if (filters.dueFilter === 'internal' && task.deadlineKind !== 'Internal') return false;

    return true;
  });
}

export function validateTaskInput(
  input: {
    applicationId: string;
    requirementType: string;
    description: string;
    dueDate: string;
    deadlineKind: 'Official' | 'Internal';
    supportingUrl?: string;
    isNew?: boolean;
  },
  validApplicationIds: string[],
  now: Date = new Date()
): string | null {
  if (!input.applicationId.trim()) {
    return 'Every task must reference a valid parent Application ID.';
  }
  if (validApplicationIds.length > 0 && !validApplicationIds.includes(input.applicationId)) {
    return 'Selected parent Application ID is not valid.';
  }
  if (!input.requirementType.trim()) {
    return 'Requirement type is required.';
  }
  if (!input.description.trim()) {
    return 'Task description is required.';
  }
  if (input.supportingUrl?.trim()) {
    try {
      const parsed = new URL(input.supportingUrl.trim());
      if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
        return 'Supporting URL must use http:// or https://.';
      }
    } catch {
      return 'Enter a valid supporting URL.';
    }
  }
  if (input.isNew && input.deadlineKind === 'Internal' && input.dueDate.trim()) {
    const due = new Date(input.dueDate);
    if (Number.isNaN(due.getTime())) return 'Invalid due date.';
    if (differenceInCalendarDays(due, now) < 0) {
      return 'Internal target deadlines cannot be created in the past.';
    }
  }
  return null;
}

export function completeTaskRecord(task: V2TaskRecord, now: Date = new Date()): V2TaskRecord {
  const ts = now.toISOString();
  return {
    ...task,
    status: 'Completed',
    completedAt: ts,
    remindersSuppressed: true,
    auditLog: [
      ...task.auditLog,
      { id: `audit-${Date.now()}`, timestamp: ts, action: 'Marked Completed (future reminders suppressed)' },
    ],
  };
}

export function reopenTaskRecord(task: V2TaskRecord, now: Date = new Date()): V2TaskRecord {
  const ts = now.toISOString();
  return {
    ...task,
    status: 'In Progress',
    completedAt: null,
    cancelledAt: null,
    remindersSuppressed: false,
    auditLog: [
      ...task.auditLog,
      { id: `audit-${Date.now()}`, timestamp: ts, action: 'Reopened task (applicable reminders re-enabled)' },
    ],
  };
}

export function cancelTaskRecord(task: V2TaskRecord, now: Date = new Date()): V2TaskRecord {
  const ts = now.toISOString();
  return {
    ...task,
    status: 'Cancelled',
    cancelledAt: ts,
    remindersSuppressed: true,
    auditLog: [
      ...task.auditLog,
      { id: `audit-${Date.now()}`, timestamp: ts, action: 'Cancelled task (future reminders suppressed)' },
    ],
  };
}

export const DEMO_TASKS: V2TaskRecord[] = [
  {
    id: 'task-demo-101',
    applicationId: 'demo-app-eth',
    opportunityTitle: 'ETH Zurich ESOP Master Scholarship (DEMO)',
    requirementType: 'Recommendation',
    description: 'Confirm two academic reference letters uploaded by referees',
    dueDate: '2026-12-26',
    deadlineKind: 'Internal',
    status: 'In Progress',
    priority: 'Critical',
    ownerOrContact: 'Prof. H. Mueller',
    supportingUrl: 'https://example.edu/eth-esop-referees',
    completedAt: null,
    notes: 'Sent draft CV and thesis outline on 15 Dec.',
    remindersSuppressed: false,
    auditLog: [
      { id: 'al-1', timestamp: '2026-12-12T08:00:00Z', action: 'Created task linked to demo-app-eth' },
    ],
    isDemo: true,
  },
  {
    id: 'task-demo-102',
    applicationId: 'demo-app-eth',
    opportunityTitle: 'ETH Zurich ESOP Master Scholarship (DEMO)',
    requirementType: 'Proposal',
    description: 'Upload final Master thesis pre-proposal & pay CHF 150 fee',
    dueDate: '2027-01-15',
    deadlineKind: 'Official',
    status: 'Not Started',
    priority: 'High',
    ownerOrContact: 'Applicant',
    supportingUrl: 'https://example.edu/eth-esop',
    completedAt: null,
    notes: 'Must adhere to 10-page limit.',
    remindersSuppressed: false,
    auditLog: [
      { id: 'al-2', timestamp: '2026-12-12T08:05:00Z', action: 'Created task from official call requirements' },
    ],
    isDemo: true,
  },
  {
    id: 'task-demo-103',
    applicationId: 'demo-app-eth',
    opportunityTitle: 'ETH Zurich ESOP Master Scholarship (DEMO)',
    requirementType: 'Transcript',
    description: 'Verify certified Bachelor transcript PDF',
    dueDate: '2026-12-10',
    deadlineKind: 'Internal',
    status: 'Completed',
    priority: 'Medium',
    ownerOrContact: 'Registrar Office',
    supportingUrl: null,
    completedAt: '2026-12-09T14:20:00Z',
    notes: 'Verified official seal.',
    remindersSuppressed: true,
    auditLog: [
      { id: 'al-3', timestamp: '2026-12-09T14:20:00Z', action: 'Marked Completed (future reminders suppressed)' },
    ],
    isDemo: true,
  },
];

export type { TaskPriority, TaskStatus };
