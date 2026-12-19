import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { addDays, format } from 'date-fns';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useAuthStore } from '../store/authStore';
import { fetchOpportunities } from '../services/opportunityService';
import { fetchV2Tasks } from '../services/taskService';
import type { Opportunity } from '../types/opportunity.types';
import { DEMO_TASKS } from '../utils/taskUtils';
import { TASK_STATUSES, type V2TaskRecord } from '../types/v2.types';
import {
  addMonths,
  buildCalendarEvents,
  DEFAULT_USER_TIMEZONE,
  getMonthGridDays,
  getWeekDays,
  subMonths,
  type CalendarDeadlineEvent,
} from '../utils/calendarUtils';
import { Button } from '../components/ui/Button';
import { Select } from '../components/ui/Select';
import { EmptyState, LoadingState } from '../components/ui/StateFeedback';

type CalendarView = 'month' | 'week' | 'agenda' | 'upcoming' | 'overdue';

const CATEGORY_LABELS: Record<CalendarDeadlineEvent['category'], string> = {
  official_application_deadline: 'Official Application Deadline',
  official_prerequisite_deadline: 'Official Prerequisite Deadline',
  internal_task: 'Internal Preparation Target',
  deadline_reminder: 'Application Deadline Reminder',
  task_reminder: 'Task Reminder',
  completed_task: 'Completed Task Record',
};

export function Calendar() {
  const accessToken = useAuthStore((s) => s.accessToken);
  const [opportunities, setOpportunities] = useState<Opportunity[]>([]);
  const [tasks, setTasks] = useState<V2TaskRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [showDemo, setShowDemo] = useState(false);

  const [view, setView] = useState<CalendarView>('month');
  const [anchorDate, setAnchorDate] = useState(() => new Date());
  const [selectedDayKey, setSelectedDayKey] = useState(() => format(new Date(), 'yyyy-MM-dd'));
  const [userTimeZone, setUserTimeZone] = useState(DEFAULT_USER_TIMEZONE);

  const [appFilter, setAppFilter] = useState('');
  const [kindFilter, setKindFilter] = useState<'' | 'Official' | 'Internal'>('');
  const [taskStatusFilter, setTaskStatusFilter] = useState('');

  const load = useCallback(async () => {
    if (!accessToken) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const [oppsRes, v2Tasks] = await Promise.all([
        fetchOpportunities(accessToken, { limit: 100 }).catch(() => ({ data: [] })),
        fetchV2Tasks(accessToken),
      ]);
      setOpportunities(oppsRes.data);
      setTasks(v2Tasks ?? []);
    } finally {
      setLoading(false);
    }
  }, [accessToken]);

  useEffect(() => {
    void load();
  }, [load]);

  const effectiveTasks = useMemo(() => (showDemo ? DEMO_TASKS : tasks), [showDemo, tasks]);
  const allEvents = useMemo(
    () => buildCalendarEvents(opportunities, effectiveTasks, userTimeZone),
    [opportunities, effectiveTasks, userTimeZone]
  );

  const filteredEvents = useMemo(() => {
    return allEvents.filter((ev) => {
      if (appFilter && ev.applicationId !== appFilter) return false;
      if (kindFilter && ev.deadlineKind !== kindFilter) return false;
      if (taskStatusFilter && ev.taskStatus !== taskStatusFilter) return false;
      return true;
    });
  }, [allEvents, appFilter, kindFilter, taskStatusFilter]);

  const applicationOptions = useMemo(() => {
    const map = new Map<string, string>();
    for (const ev of allEvents) {
      map.set(ev.applicationId, ev.applicationTitle);
    }
    return Array.from(map.entries()).map(([id, title]) => ({ id, title }));
  }, [allEvents]);

  const selectedDayEvents = useMemo(
    () => filteredEvents.filter((ev) => ev.localDateKey === selectedDayKey),
    [filteredEvents, selectedDayKey]
  );

  const upcomingEvents = useMemo(
    () =>
      filteredEvents.filter(
        (ev) =>
          !ev.isExpired &&
          (ev.category === 'official_application_deadline' ||
            ev.category === 'official_prerequisite_deadline' ||
            ev.category === 'internal_task')
      ),
    [filteredEvents]
  );

  const overdueEvents = useMemo(
    () =>
      filteredEvents.filter(
        (ev) =>
          ev.isExpired &&
          ev.category !== 'completed_task' &&
          ev.taskStatus !== 'Completed' &&
          ev.taskStatus !== 'Cancelled'
      ),
    [filteredEvents]
  );

  const monthDays = useMemo(() => getMonthGridDays(anchorDate), [anchorDate]);
  const weekDays = useMemo(() => getWeekDays(anchorDate), [anchorDate]);

  const navigatePrev = () => {
    setAnchorDate((d) => (view === 'week' ? addDays(d, -7) : subMonths(d, 1)));
  };

  const navigateNext = () => {
    setAnchorDate((d) => (view === 'week' ? addDays(d, 7) : addMonths(d, 1)));
  };

  if (loading) return <LoadingState label="Loading calendar and deadlines…" rows={5} />;

  return (
    <div className="space-y-6 animate-fade-in">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b border-[var(--ov-border)] pb-4">
        <div>
          <div className="flex items-center gap-2">
            <h1>Calendar & Deadline Manager</h1>
            {showDemo && (
              <span className="border border-[var(--ov-border-strong)] px-1.5 py-0.5 text-[10px] font-semibold uppercase text-[var(--ov-text-muted)]">
                DEMO
              </span>
            )}
          </div>
          <p className="mt-0.5 text-sm text-[var(--ov-text-muted)]">
            Preserves official source time zones without inventing missing cutoff times. Active zone: <span className="font-mono text-[var(--ov-navy)]">{userTimeZone}</span>.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button variant="secondary" size="sm" onClick={() => setShowDemo((v) => !v)}>
            {showDemo ? 'Hide DEMO task dates' : 'Include DEMO task dates'}
          </Button>
          <Button variant="secondary" size="sm" onClick={() => setAnchorDate(new Date())}>
            Today
          </Button>
        </div>
      </header>

      {/* View Switcher & Filters */}
      <section aria-label="Calendar controls" className="card p-4 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Calendar views">
            {(
              [
                { id: 'month', label: 'Month' },
                { id: 'week', label: 'Week' },
                { id: 'agenda', label: 'Agenda' },
                { id: 'upcoming', label: `Upcoming (${upcomingEvents.length})` },
                { id: 'overdue', label: `Overdue / History (${overdueEvents.length})` },
              ] as const
            ).map((tab) => (
              <Button
                key={tab.id}
                variant={view === tab.id ? 'primary' : 'secondary'}
                size="sm"
                role="tab"
                aria-selected={view === tab.id}
                onClick={() => setView(tab.id)}
              >
                {tab.label}
              </Button>
            ))}
          </div>

          <div className="flex items-center gap-2">
            <Button variant="secondary" size="sm" onClick={navigatePrev} aria-label="Previous period">
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            </Button>
            <span className="min-w-[140px] text-center text-sm font-semibold text-[var(--ov-navy)]">
              {format(anchorDate, 'MMMM yyyy')}
            </span>
            <Button variant="secondary" size="sm" onClick={navigateNext} aria-label="Next period">
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </Button>
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Select
            label="Filter by Application"
            value={appFilter}
            onChange={(e) => setAppFilter(e.target.value)}
          >
            <option value="">All applications</option>
            {applicationOptions.map((a) => (
              <option key={a.id} value={a.id}>{a.title}</option>
            ))}
          </Select>

          <Select
            label="Deadline Type"
            value={kindFilter}
            onChange={(e) => setKindFilter(e.target.value as '' | 'Official' | 'Internal')}
          >
            <option value="">Official & Internal</option>
            <option value="Official">Official deadlines only</option>
            <option value="Internal">Internal targets only</option>
          </Select>

          <Select
            label="Task Status"
            value={taskStatusFilter}
            onChange={(e) => setTaskStatusFilter(e.target.value)}
          >
            <option value="">All statuses</option>
            {TASK_STATUSES.map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </Select>

          <Select
            label="Display Time Zone"
            value={userTimeZone}
            onChange={(e) => setUserTimeZone(e.target.value)}
          >
            <option value="Asia/Jakarta">Asia/Jakarta (WIB, UTC+7)</option>
            <option value="UTC">UTC</option>
            <option value="Europe/London">Europe/London</option>
            <option value="Europe/Zurich">Europe/Zurich</option>
            <option value="America/New_York">America/New_York</option>
          </Select>
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-12 items-start">
        <div className="lg:col-span-8">
          {(view === 'month' || view === 'week') && (
            <section aria-label={`${view} grid`} className="card p-4">
              <div className="grid grid-cols-7 gap-1 border-b border-[var(--ov-border)] pb-2 mb-2 text-center">
                {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => (
                  <span key={d} className="label">{d}</span>
                ))}
              </div>

              <div className="grid grid-cols-7 gap-1">
                {(view === 'month' ? monthDays : weekDays).map((day) => {
                  const key = format(day, 'yyyy-MM-dd');
                  const dayEvents = filteredEvents.filter((e) => e.localDateKey === key);
                  const isSelected = key === selectedDayKey;
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setSelectedDayKey(key)}
                      aria-pressed={isSelected}
                      className={`min-h-[76px] rounded border p-1.5 text-left transition-colors ${
                        isSelected
                          ? 'border-[var(--ov-primary)] bg-[var(--ov-primary-soft)]'
                          : 'border-[var(--ov-border)] bg-[var(--ov-surface)] hover:bg-[var(--ov-bg)]'
                      }`}
                    >
                      <span className="block font-mono text-xs font-semibold text-[var(--ov-navy)]">
                        {format(day, 'd')}
                      </span>
                      {dayEvents.slice(0, 2).map((ev) => (
                        <span
                          key={ev.id}
                          className={`mt-1 block truncate text-[10px] ${
                            ev.deadlineKind === 'Official'
                              ? 'text-[var(--ov-primary)] font-medium'
                              : 'text-[var(--ov-text-muted)]'
                          }`}
                        >
                          {ev.deadlineKind === 'Official' ? '● ' : '○ '}
                          {ev.title}
                        </span>
                      ))}
                      {dayEvents.length > 2 && (
                        <span className="block text-[10px] font-mono text-[var(--ov-text-dim)]">
                          +{dayEvents.length - 2} more
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </section>
          )}

          {(view === 'agenda' || view === 'upcoming' || view === 'overdue') && (
            <section aria-label={`${view} list`} className="card">
              {(() => {
                const list =
                  view === 'upcoming'
                    ? upcomingEvents
                    : view === 'overdue'
                      ? overdueEvents
                      : filteredEvents;
                if (list.length === 0) {
                  return (
                    <EmptyState
                      title={`No ${view} events`}
                      description="Events appear here from saved application deadlines and linked tasks."
                    />
                  );
                }
                return (
                  <ul className="divide-y divide-[var(--ov-border)]">
                    {list.map((ev) => (
                      <li key={ev.id} className="p-4 space-y-1">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-xs font-medium text-[var(--ov-primary)]">
                            {CATEGORY_LABELS[ev.category]} · {ev.deadlineKind}
                          </span>
                          <span className="font-mono text-xs text-[var(--ov-navy)]">
                            {ev.isExpired
                              ? `Closed (${Math.abs(ev.daysRemaining)}d ago)`
                              : ev.daysRemaining === 0
                                ? 'Today'
                                : `${ev.daysRemaining}d left`}
                          </span>
                        </div>
                        <p className="text-sm font-semibold text-[var(--ov-navy)]">{ev.title}</p>
                        <p className="text-xs font-mono text-[var(--ov-text-muted)]">
                          Local ({userTimeZone}): {ev.localFormatted}
                          {ev.utcEquivalent ? ` · UTC: ${ev.utcEquivalent}` : ''}
                        </p>
                        <div className="flex flex-wrap gap-3 pt-1 text-xs">
                          <Link to={`/applications/${ev.applicationId}`} className="text-[var(--ov-primary)]">
                            Open application →
                          </Link>
                          {ev.taskId && (
                            <Link to={`/tasks?applicationId=${encodeURIComponent(ev.applicationId)}`} className="text-[var(--ov-primary)]">
                              Open task →
                            </Link>
                          )}
                        </div>
                      </li>
                    ))}
                  </ul>
                );
              })()}
            </section>
          )}
        </div>

        {/* Day Inspector */}
        <aside className="lg:col-span-4 card p-5 space-y-3" aria-labelledby="selected-day-heading">
          <h2 id="selected-day-heading" className="text-sm font-semibold text-[var(--ov-navy)] border-b border-[var(--ov-border)] pb-2">
            Events on {selectedDayKey}
          </h2>
          {selectedDayEvents.length === 0 ? (
            <p className="text-xs text-[var(--ov-text-muted)]">
              No deadlines, tasks, or reminders scheduled on this date.
            </p>
          ) : (
            <ul className="space-y-3">
              {selectedDayEvents.map((ev) => (
                <li key={ev.id} className="border-b border-[var(--ov-border)] pb-3 last:border-0 last:pb-0 space-y-1 text-xs">
                  <p className="font-semibold text-[var(--ov-navy)]">{ev.title}</p>
                  <p className="text-[var(--ov-text-muted)]">
                    {CATEGORY_LABELS[ev.category]} ({ev.deadlineKind})
                  </p>
                  <p className="font-mono text-[11px] text-[var(--ov-text)]">
                    Source: {ev.sourceDate} {ev.sourceTime ?? '(no time specified)'} {ev.sourceTimeZone ?? ''}
                  </p>
                  <p className="font-mono text-[11px] text-[var(--ov-text-muted)]">
                    Local: {ev.localFormatted}
                  </p>
                  <div className="flex gap-3 pt-1">
                    <Link to={`/applications/${ev.applicationId}`} className="text-[var(--ov-primary)]">
                      Application
                    </Link>
                    {ev.taskId && (
                      <Link to="/tasks" className="text-[var(--ov-primary)]">
                        Tasks
                      </Link>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </aside>
      </div>
    </div>
  );
}
