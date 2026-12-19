import { describe, expect, it } from 'vitest';
import {
  cancelTaskRecord,
  completeTaskRecord,
  computeTaskSummary,
  DEMO_TASKS,
  filterTasks,
  reopenTaskRecord,
  validateTaskInput,
} from './taskUtils';

describe('taskUtils', () => {
  const now = new Date('2026-12-18T09:00:00Z');

  it('computes summary counts and filters by application, priority, status, and due type', () => {
    const summary = computeTaskSummary(DEMO_TASKS, now);
    expect(summary.totalActive).toBe(2);
    expect(summary.completed).toBe(1);

    const officialOnly = filterTasks(
      DEMO_TASKS,
      { search: '', applicationId: 'demo-app-eth', priority: 'High', status: 'Not Started', dueFilter: 'official' },
      now
    );
    expect(officialOnly.map((t) => t.id)).toEqual(['task-demo-102']);
  });

  it('rejects missing parent application ID and past internal targets', () => {
    expect(
      validateTaskInput(
        {
          applicationId: '',
          requirementType: 'CV',
          description: 'Update CV',
          dueDate: '2026-12-28',
          deadlineKind: 'Internal',
          isNew: true,
        },
        ['demo-app-eth'],
        now
      )
    ).toContain('parent Application ID');

    expect(
      validateTaskInput(
        {
          applicationId: 'demo-app-eth',
          requirementType: 'CV',
          description: 'Update CV',
          dueDate: '2026-12-10',
          deadlineKind: 'Internal',
          isNew: true,
        },
        ['demo-app-eth'],
        now
      )
    ).toContain('past');
  });

  it('suppresses reminders on complete/cancel and restores on reopen with audit entries', () => {
    const target = DEMO_TASKS[0];
    const completed = completeTaskRecord(target, now);
    expect(completed.status).toBe('Completed');
    expect(completed.remindersSuppressed).toBe(true);
    expect(completed.completedAt).toBe(now.toISOString());
    expect(completed.auditLog.length).toBe(target.auditLog.length + 1);

    const reopened = reopenTaskRecord(completed, now);
    expect(reopened.status).toBe('In Progress');
    expect(reopened.remindersSuppressed).toBe(false);
    expect(reopened.completedAt).toBeNull();

    const cancelled = cancelTaskRecord(reopened, now);
    expect(cancelled.status).toBe('Cancelled');
    expect(cancelled.remindersSuppressed).toBe(true);
  });
});
