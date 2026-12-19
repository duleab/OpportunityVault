import {
  addDays,
  addMonths,
  differenceInCalendarDays,
  endOfMonth,
  endOfWeek,
  format,
  startOfMonth,
  startOfWeek,
  subMonths,
} from 'date-fns';
import type { Opportunity } from '../types/opportunity.types';
import type { V2TaskRecord } from '../types/v2.types';

export type CalendarEventCategory =
  | 'official_application_deadline'
  | 'official_prerequisite_deadline'
  | 'internal_task'
  | 'deadline_reminder'
  | 'task_reminder'
  | 'completed_task';

export interface CalendarDeadlineEvent {
  id: string;
  title: string;
  applicationId: string;
  applicationTitle: string;
  taskId?: string;
  category: CalendarEventCategory;
  deadlineKind: 'Official' | 'Internal';
  taskStatus?: V2TaskRecord['status'];
  // Preserved source deadline details
  sourceDate: string;          // YYYY-MM-DD
  sourceTime: string | null;   // HH:mm or null if date-only
  sourceTimeZone: string | null;
  sourceSpecifiedTime: boolean;
  utcEquivalent: string | null;
  localFormatted: string;      // Converted to userTimeZone (default Asia/Jakarta)
  localDateKey: string;        // YYYY-MM-DD in userTimeZone
  daysRemaining: number;
  isExpired: boolean;
  isDemo: boolean;
}

export const DEFAULT_USER_TIMEZONE = 'Asia/Jakarta';

export function formatInTimeZone(
  isoOrDate: string,
  timeZone: string = DEFAULT_USER_TIMEZONE,
  includeTime: boolean = true
): { formatted: string; dateKey: string } {
  const parsed = new Date(isoOrDate);
  if (Number.isNaN(parsed.getTime())) {
    return { formatted: isoOrDate, dateKey: isoOrDate.slice(0, 10) };
  }

  // Build YYYY-MM-DD in the target timezone safely
  const dateParts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(parsed);

  if (!includeTime) {
    const label = new Intl.DateTimeFormat('en-GB', {
      timeZone,
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    }).format(parsed);
    return { formatted: `${label} (Date only — time not specified)`, dateKey: dateParts };
  }

  const label = new Intl.DateTimeFormat('en-GB', {
    timeZone,
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
    timeZoneName: 'short',
  }).format(parsed);

  return { formatted: label, dateKey: dateParts };
}

/**
 * Parses an official deadline string while NEVER inventing 23:59 when only a date was given.
 */
export function parsePreservedDeadline(
  rawDeadline: string,
  explicitSourceTimeZone: string | null,
  explicitHasTime: boolean | undefined,
  userTimeZone: string = DEFAULT_USER_TIMEZONE,
  now: Date = new Date()
) {
  const trimmed = rawDeadline.trim();
  const isDateOnly = explicitHasTime === false || /^\d{4}-\d{2}-\d{2}$/.test(trimmed);

  if (isDateOnly) {
    const sourceDate = trimmed.slice(0, 10);
    const daysRemaining = differenceInCalendarDays(new Date(`${sourceDate}T00:00:00`), new Date(format(now, 'yyyy-MM-dd') + 'T00:00:00'));
    return {
      sourceDate,
      sourceTime: null,
      sourceTimeZone: explicitSourceTimeZone,
      sourceSpecifiedTime: false,
      utcEquivalent: null, // Never invent 23:59 UTC when no source time was published
      localFormatted: `${sourceDate} (Date only — time not stated)`,
      localDateKey: sourceDate,
      daysRemaining,
      isExpired: daysRemaining < 0,
    };
  }

  const parsed = new Date(trimmed);
  if (Number.isNaN(parsed.getTime())) {
    return null;
  }

  const sourceDate = trimmed.slice(0, 10);
  const timeMatch = trimmed.match(/T(\d{2}:\d{2})/);
  const sourceTime = timeMatch ? timeMatch[1] : format(parsed, 'HH:mm');
  const utcEquivalent = parsed.toISOString();
  const { formatted, dateKey } = formatInTimeZone(trimmed, userTimeZone, true);
  const daysRemaining = differenceInCalendarDays(parsed, now);

  return {
    sourceDate,
    sourceTime,
    sourceTimeZone: explicitSourceTimeZone ?? 'UTC (inferred from ISO)',
    sourceSpecifiedTime: true,
    utcEquivalent,
    localFormatted: formatted,
    localDateKey: dateKey,
    daysRemaining,
    isExpired: parsed.getTime() < now.getTime(),
  };
}

export function buildCalendarEvents(
  opportunities: Opportunity[],
  tasks: V2TaskRecord[],
  userTimeZone: string = DEFAULT_USER_TIMEZONE,
  now: Date = new Date()
): CalendarDeadlineEvent[] {
  const events: CalendarDeadlineEvent[] = [];

  for (const opp of opportunities) {
    if (!opp.deadline) continue;
    const explicitZone =
      typeof opp.aiExtractedData?.sourceTimeZone === 'string'
        ? opp.aiExtractedData.sourceTimeZone
        : null;
    const explicitHasTime =
      typeof opp.aiExtractedData?.sourceHasTime === 'boolean'
        ? opp.aiExtractedData.sourceHasTime
        : !/^\d{4}-\d{2}-\d{2}$/.test(opp.deadline) && !opp.deadline.endsWith('T00:00:00.000Z');

    const parsed = parsePreservedDeadline(
      opp.deadline,
      explicitZone,
      explicitHasTime,
      userTimeZone,
      now
    );
    if (!parsed) continue;

    events.push({
      id: `cal-opp-${opp.id}`,
      title: `${opp.name} — Official Application Deadline`,
      applicationId: opp.id,
      applicationTitle: opp.name,
      category: 'official_application_deadline',
      deadlineKind: 'Official',
      ...parsed,
      isDemo: false,
    });

    if (!parsed.isExpired) {
      // Distinct Application Deadline Reminder (3 days before)
      const reminderDate = addDays(new Date(`${parsed.localDateKey}T08:30:00`), -3);
      const remKey = format(reminderDate, 'yyyy-MM-dd');
      events.push({
        id: `cal-app-rem-${opp.id}`,
        title: `Application Reminder (3d before): ${opp.name}`,
        applicationId: opp.id,
        applicationTitle: opp.name,
        category: 'deadline_reminder',
        deadlineKind: 'Official',
        sourceDate: remKey,
        sourceTime: '08:30',
        sourceTimeZone: userTimeZone,
        sourceSpecifiedTime: true,
        utcEquivalent: reminderDate.toISOString(),
        localFormatted: `${remKey} 08:30 (${userTimeZone})`,
        localDateKey: remKey,
        daysRemaining: differenceInCalendarDays(reminderDate, now),
        isExpired: reminderDate.getTime() < now.getTime(),
        isDemo: false,
      });
    }
  }

  for (const task of tasks) {
    if (!task.dueDate) continue;
    const parsed = parsePreservedDeadline(
      task.dueDate,
      null,
      false,
      userTimeZone,
      now
    );
    if (!parsed) continue;

    const category: CalendarEventCategory =
      task.status === 'Completed'
        ? 'completed_task'
        : task.deadlineKind === 'Official'
          ? 'official_prerequisite_deadline'
          : 'internal_task';

    events.push({
      id: `cal-task-${task.id}`,
      title: task.description,
      applicationId: task.applicationId,
      applicationTitle: task.opportunityTitle,
      taskId: task.id,
      category,
      deadlineKind: task.deadlineKind,
      taskStatus: task.status,
      ...parsed,
      isDemo: task.isDemo,
    });

    if (task.status !== 'Completed' && task.status !== 'Cancelled' && !task.remindersSuppressed && !parsed.isExpired) {
      const remDate = addDays(new Date(`${parsed.localDateKey}T08:30:00`), -3);
      const remKey = format(remDate, 'yyyy-MM-dd');
      events.push({
        id: `cal-task-rem-${task.id}`,
        title: `Task Reminder (3d before): ${task.description}`,
        applicationId: task.applicationId,
        applicationTitle: task.opportunityTitle,
        taskId: task.id,
        category: 'task_reminder',
        deadlineKind: task.deadlineKind,
        taskStatus: task.status,
        sourceDate: remKey,
        sourceTime: '08:30',
        sourceTimeZone: userTimeZone,
        sourceSpecifiedTime: true,
        utcEquivalent: remDate.toISOString(),
        localFormatted: `${remKey} 08:30 (${userTimeZone})`,
        localDateKey: remKey,
        daysRemaining: differenceInCalendarDays(remDate, now),
        isExpired: remDate.getTime() < now.getTime(),
        isDemo: task.isDemo,
      });
    }
  }

  return events.sort((a, b) => a.localDateKey.localeCompare(b.localDateKey));
}

export function getMonthGridDays(anchor: Date): Date[] {
  const start = startOfWeek(startOfMonth(anchor), { weekStartsOn: 1 });
  const end = endOfWeek(endOfMonth(anchor), { weekStartsOn: 1 });
  const days: Date[] = [];
  let cursor = start;
  while (cursor <= end) {
    days.push(cursor);
    cursor = addDays(cursor, 1);
  }
  return days;
}

export function getWeekDays(anchor: Date): Date[] {
  const start = startOfWeek(anchor, { weekStartsOn: 1 });
  return Array.from({ length: 7 }, (_, i) => addDays(start, i));
}

export { addMonths, subMonths };
