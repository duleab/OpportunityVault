import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { Check, Plus, RotateCcw, XCircle } from 'lucide-react';
import { useAuthStore } from '../store/authStore';
import { fetchOpportunities } from '../services/opportunityService';
import { fetchV2Tasks, patchV2TaskStatus, saveV2Task } from '../services/taskService';
import { DEMO_V2_APPLICATIONS } from '../utils/applicationUtils';
import {
  cancelTaskRecord,
  completeTaskRecord,
  computeTaskSummary,
  DEMO_TASKS,
  filterTasks,
  reopenTaskRecord,
  validateTaskInput,
  type TaskFilterCriteria,
} from '../utils/taskUtils';
import {
  TASK_PRIORITIES,
  TASK_STATUSES,
  type DeadlineKind,
  type TaskPriority,
  type TaskStatus,
  type V2TaskRecord,
} from '../types/v2.types';
import { Button } from '../components/ui/Button';
import { Input, Textarea } from '../components/ui/Input';
import { Select } from '../components/ui/Select';
import { EmptyState, LoadingState } from '../components/ui/StateFeedback';

export function Tasks() {
  const accessToken = useAuthStore((s) => s.accessToken);
  const [searchParams] = useSearchParams();
  const [tasks, setTasks] = useState<V2TaskRecord[]>([]);
  const [parentOptions, setParentOptions] = useState<{ id: string; title: string }[]>([]);
  const [backendReady, setBackendReady] = useState(false);
  const [showDemo, setShowDemo] = useState(false);
  const [loading, setLoading] = useState(true);

  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);
  const [editingTaskId, setEditingTaskId] = useState<string | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const [filters, setFilters] = useState<TaskFilterCriteria>({
    search: '',
    applicationId: searchParams.get('applicationId') ?? '',
    priority: '',
    status: '',
    dueFilter: '',
  });

  const [form, setForm] = useState({
    applicationId: searchParams.get('applicationId') ?? '',
    requirementType: 'Document',
    description: '',
    dueDate: '',
    deadlineKind: 'Internal' as DeadlineKind,
    priority: 'High' as TaskPriority,
    status: 'Not Started' as TaskStatus,
    ownerOrContact: 'Applicant',
    supportingUrl: '',
    notes: '',
  });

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
      const realParents = oppsRes.data.map((o) => ({ id: o.id, title: o.name }));
      setParentOptions(realParents);

      if (v2Tasks !== null) {
        setBackendReady(true);
        setTasks(v2Tasks);
      } else {
        setBackendReady(false);
        setTasks([]);
      }
    } finally {
      setLoading(false);
    }
  }, [accessToken]);

  useEffect(() => {
    void load();
  }, [load]);

  const displayedTasks = useMemo(() => (showDemo ? DEMO_TASKS : tasks), [showDemo, tasks]);
  const availableParents = useMemo(
    () =>
      showDemo
        ? DEMO_V2_APPLICATIONS.map((a) => ({ id: a.id, title: a.title }))
        : parentOptions,
    [showDemo, parentOptions]
  );

  const [localTasksOverride, setLocalTasksOverride] = useState<Record<string, V2TaskRecord[]>>({});
  const effectiveTasks = localTasksOverride[showDemo ? 'demo' : 'real'] ?? displayedTasks;

  const setEffectiveTasks = (updater: (prev: V2TaskRecord[]) => V2TaskRecord[]) => {
    const bucket = showDemo ? 'demo' : 'real';
    setLocalTasksOverride((prev) => ({
      ...prev,
      [bucket]: updater(prev[bucket] ?? displayedTasks),
    }));
  };

  const summary = useMemo(() => computeTaskSummary(effectiveTasks), [effectiveTasks]);
  const filteredTasks = useMemo(
    () => filterTasks(effectiveTasks, filters),
    [effectiveTasks, filters]
  );

  const selectedTask = useMemo(
    () => effectiveTasks.find((t) => t.id === selectedTaskId) ?? filteredTasks[0] ?? null,
    [effectiveTasks, selectedTaskId, filteredTasks]
  );

  const openCreateForm = () => {
    setEditingTaskId(null);
    setFormError(null);
    setForm({
      applicationId: availableParents[0]?.id ?? '',
      requirementType: 'Document',
      description: '',
      dueDate: '',
      deadlineKind: 'Internal',
      priority: 'High',
      status: 'Not Started',
      ownerOrContact: 'Applicant',
      supportingUrl: '',
      notes: '',
    });
    setFormOpen(true);
  };

  const openEditForm = (task: V2TaskRecord) => {
    setEditingTaskId(task.id);
    setFormError(null);
    setForm({
      applicationId: task.applicationId,
      requirementType: task.requirementType,
      description: task.description,
      dueDate: task.dueDate ?? '',
      deadlineKind: task.deadlineKind,
      priority: task.priority,
      status: task.status,
      ownerOrContact: task.ownerOrContact,
      supportingUrl: task.supportingUrl ?? '',
      notes: task.notes,
    });
    setFormOpen(true);
  };

  const handleSaveTask = async (e: React.FormEvent) => {
    e.preventDefault();
    const err = validateTaskInput(
      { ...form, isNew: !editingTaskId },
      availableParents.map((p) => p.id)
    );
    if (err) {
      setFormError(err);
      return;
    }
    setFormError(null);

    const parent = availableParents.find((p) => p.id === form.applicationId);
    const parentTitle = parent?.title ?? form.applicationId;

    if (!showDemo && backendReady && accessToken) {
      try {
        const saved = await saveV2Task(accessToken, {
          id: editingTaskId ?? undefined,
          applicationId: form.applicationId,
          opportunityTitle: parentTitle,
          requirementType: form.requirementType.trim(),
          description: form.description.trim(),
          dueDate: form.dueDate || null,
          deadlineKind: form.deadlineKind,
          priority: form.priority,
          status: form.status,
          ownerOrContact: form.ownerOrContact.trim(),
          supportingUrl: form.supportingUrl.trim() || null,
          notes: form.notes.trim(),
        });
        if (saved) {
          setEffectiveTasks((prev) =>
            editingTaskId ? prev.map((t) => (t.id === saved.id ? saved : t)) : [saved, ...prev]
          );
          setSelectedTaskId(saved.id);
          setFormOpen(false);
          toast.success(editingTaskId ? 'Task updated.' : 'Task created.');
          return;
        }
      } catch (saveErr) {
        setFormError(saveErr instanceof Error ? saveErr.message : 'Unable to save task.');
        return;
      }
    }

    const nowIso = new Date().toISOString();
    const stableId = editingTaskId ?? `task-${Date.now()}`;
    const existing = effectiveTasks.find((t) => t.id === stableId);
    const nextRecord: V2TaskRecord = {
      id: stableId,
      applicationId: form.applicationId,
      opportunityTitle: parentTitle,
      requirementType: form.requirementType.trim(),
      description: form.description.trim(),
      dueDate: form.dueDate || null,
      deadlineKind: form.deadlineKind,
      status: form.status,
      priority: form.priority,
      ownerOrContact: form.ownerOrContact.trim(),
      supportingUrl: form.supportingUrl.trim() || null,
      completedAt: form.status === 'Completed' ? existing?.completedAt ?? nowIso : null,
      notes: form.notes.trim(),
      remindersSuppressed: form.status === 'Completed' || form.status === 'Cancelled',
      auditLog: [
        ...(existing?.auditLog ?? []),
        {
          id: `audit-${Date.now()}`,
          timestamp: nowIso,
          action: editingTaskId ? 'Updated task details' : 'Created preparation task',
        },
      ],
      isDemo: showDemo,
    };

    setEffectiveTasks((prev) =>
      editingTaskId ? prev.map((t) => (t.id === stableId ? nextRecord : t)) : [nextRecord, ...prev]
    );
    setSelectedTaskId(stableId);
    setFormOpen(false);
    toast.success(
      showDemo
        ? 'DEMO task saved in local preview only.'
        : 'Task saved in session state (backend V2 tasks endpoint pending).'
    );
  };

  // Persist status changes on the server when the V2 backend is available.
  // The UI only reflects the change after the update is committed, so reminder
  // suppression is never shown before it actually happened.
  const applyStatusChange = async (
    task: V2TaskRecord,
    nextStatus: V2TaskRecord['status'],
    localTransform: (t: V2TaskRecord) => V2TaskRecord,
    successMessage: string
  ) => {
    if (!showDemo && backendReady && accessToken && !task.isDemo) {
      try {
        const saved = await patchV2TaskStatus(accessToken, task.id, nextStatus);
        setEffectiveTasks((prev) => prev.map((t) => (t.id === task.id ? saved : t)));
        toast.success(successMessage);
      } catch (err) {
        toast.error(err instanceof Error ? err.message : 'Unable to update task.');
      }
      return;
    }
    const updated = localTransform(task);
    setEffectiveTasks((prev) => prev.map((t) => (t.id === task.id ? updated : t)));
    toast.success(showDemo ? `${successMessage} (DEMO preview only)` : `${successMessage} (session only)`);
  };

  const handleComplete = (task: V2TaskRecord) =>
    void applyStatusChange(
      task,
      'Completed',
      completeTaskRecord,
      'Task completed — future reminders suppressed. Application status unchanged.'
    );

  const handleReopen = (task: V2TaskRecord) =>
    void applyStatusChange(
      task,
      'In Progress',
      reopenTaskRecord,
      'Task reopened — applicable future reminders permitted.'
    );

  const handleCancelTask = (task: V2TaskRecord) =>
    void applyStatusChange(task, 'Cancelled', cancelTaskRecord, 'Task cancelled and audit entry recorded.');

  if (loading) return <LoadingState label="Loading preparation tasks…" rows={5} />;

  return (
    <div className="space-y-6 animate-fade-in">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b border-[var(--ov-border)] pb-4">
        <div>
          <div className="flex items-center gap-2">
            <h1>Tasks & Preparation Manager</h1>
            {showDemo && (
              <span className="border border-[var(--ov-border-strong)] px-1.5 py-0.5 text-[10px] font-semibold uppercase text-[var(--ov-text-muted)]">
                DEMO
              </span>
            )}
          </div>
          <p className="mt-0.5 text-sm text-[var(--ov-text-muted)]">
            Manage preparation checklists linked to parent applications. Official cutoffs and internal targets remain strictly separated.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button variant="secondary" size="sm" onClick={() => setShowDemo((v) => !v)}>
            {showDemo ? 'Show real workspace' : 'Preview DEMO tasks'}
          </Button>
          <Button size="sm" onClick={openCreateForm} disabled={availableParents.length === 0}>
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            New Task
          </Button>
        </div>
      </header>

      {/* Summary metrics */}
      <section aria-label="Task summary" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          { label: 'Total Active Tasks', value: summary.totalActive },
          { label: 'Due Soon (≤7d)', value: summary.dueSoon },
          { label: 'Overdue', value: summary.overdue },
          { label: 'Completed', value: summary.completed },
        ].map((card) => (
          <div key={card.label} className="card p-4">
            <p className="label">{card.label}</p>
            <p className="mt-1.5 text-2xl font-bold text-[var(--ov-navy)] font-mono tabular-nums">
              {card.value}
            </p>
          </div>
        ))}
      </section>

      {/* Filters */}
      <section aria-label="Task filters" className="card p-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <Input
          label="Search tasks"
          value={filters.search}
          onChange={(e) => setFilters((p) => ({ ...p, search: e.target.value }))}
          placeholder="Search description or type…"
        />
        <Select
          label="Application"
          value={filters.applicationId}
          onChange={(e) => setFilters((p) => ({ ...p, applicationId: e.target.value }))}
        >
          <option value="">All applications</option>
          {availableParents.map((p) => (
            <option key={p.id} value={p.id}>{p.title}</option>
          ))}
        </Select>
        <Select
          label="Priority"
          value={filters.priority}
          onChange={(e) => setFilters((p) => ({ ...p, priority: e.target.value }))}
        >
          <option value="">All priorities</option>
          {TASK_PRIORITIES.map((p) => (
            <option key={p} value={p}>{p}</option>
          ))}
        </Select>
        <Select
          label="Status"
          value={filters.status}
          onChange={(e) => setFilters((p) => ({ ...p, status: e.target.value }))}
        >
          <option value="">All statuses</option>
          {TASK_STATUSES.map((s) => (
            <option key={s} value={s}>{s}</option>
          ))}
        </Select>
        <Select
          label="Due Date Filter"
          value={filters.dueFilter}
          onChange={(e) =>
            setFilters((p) => ({ ...p, dueFilter: e.target.value as TaskFilterCriteria['dueFilter'] }))
          }
        >
          <option value="">All dates</option>
          <option value="due_soon">Due soon (≤7d)</option>
          <option value="overdue">Overdue</option>
          <option value="official">Official deadline only</option>
          <option value="internal">Internal target only</option>
        </Select>
      </section>

      {/* Create/Edit form */}
      {formOpen && (
        <form onSubmit={handleSaveTask} className="card p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-[var(--ov-border)] pb-2">
            <h2 className="text-sm font-semibold text-[var(--ov-navy)]">
              {editingTaskId ? `Edit Task (${editingTaskId})` : 'Create Preparation Task'}
            </h2>
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              className="text-xs text-[var(--ov-text-muted)] hover:text-[var(--ov-navy)]"
            >
              Close
            </button>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <Select
              label="Parent Application"
              value={form.applicationId}
              onChange={(e) => setForm((f) => ({ ...f, applicationId: e.target.value }))}
              disabled={Boolean(editingTaskId)}
            >
              {availableParents.map((p) => (
                <option key={p.id} value={p.id}>{p.title}</option>
              ))}
            </Select>
            <Input
              label="Requirement Type"
              value={form.requirementType}
              onChange={(e) => setForm((f) => ({ ...f, requirementType: e.target.value }))}
              placeholder="e.g. Recommendation, English Test"
            />
            <Input
              label="Owner / Contact"
              value={form.ownerOrContact}
              onChange={(e) => setForm((f) => ({ ...f, ownerOrContact: e.target.value }))}
            />
            <Input
              label="Due Date"
              type="date"
              value={form.dueDate}
              onChange={(e) => setForm((f) => ({ ...f, dueDate: e.target.value }))}
            />
            <Select
              label="Deadline Type"
              value={form.deadlineKind}
              onChange={(e) => setForm((f) => ({ ...f, deadlineKind: e.target.value as DeadlineKind }))}
              helperText="Internal targets are never treated as university deadlines."
            >
              <option value="Internal">Internal Target</option>
              <option value="Official">Official Deadline</option>
            </Select>
            <Select
              label="Priority"
              value={form.priority}
              onChange={(e) => setForm((f) => ({ ...f, priority: e.target.value as TaskPriority }))}
            >
              {TASK_PRIORITIES.map((p) => (
                <option key={p} value={p}>{p}</option>
              ))}
            </Select>
          </div>

          <Input
            label="Task Description"
            value={form.description}
            onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
            placeholder="Specific preparation step…"
          />

          <div className="grid gap-4 sm:grid-cols-2">
            <Input
              label="Supporting URL (optional)"
              type="url"
              value={form.supportingUrl}
              onChange={(e) => setForm((f) => ({ ...f, supportingUrl: e.target.value }))}
              placeholder="https://…"
            />
            <Textarea
              label="Notes"
              value={form.notes}
              onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))}
              className="min-h-[80px]"
            />
          </div>

          {formError && (
            <p role="alert" className="text-xs text-[var(--ov-danger)]">
              {formError}
            </p>
          )}

          <div className="flex items-center gap-3">
            <Button type="submit">{editingTaskId ? 'Save Changes' : 'Create Task'}</Button>
            <Button variant="secondary" onClick={() => setFormOpen(false)}>Cancel</Button>
          </div>
        </form>
      )}

      {/* Main split: Task table + Selected Task Details */}
      <div className="grid gap-6 lg:grid-cols-12 items-start">
        <div className="lg:col-span-7">
          {filteredTasks.length === 0 ? (
            <EmptyState
              title="No preparation tasks found"
              description={
                availableParents.length === 0
                  ? 'Save or analyze an application first, or preview DEMO tasks above.'
                  : 'Create a task linked to an existing application or clear active filters.'
              }
            />
          ) : (
            <section aria-label="Task table" className="card overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-[var(--ov-border)] bg-[var(--ov-bg)]">
                    <th scope="col" className="px-4 py-2.5 label">Task</th>
                    <th scope="col" className="px-4 py-2.5 label">Type & Deadline</th>
                    <th scope="col" className="px-4 py-2.5 label">Priority</th>
                    <th scope="col" className="px-4 py-2.5 label">Status</th>
                    <th scope="col" className="px-4 py-2.5 label">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--ov-border)]">
                  {filteredTasks.map((task) => (
                    <tr
                      key={task.id}
                      className={`hover:bg-[var(--ov-bg)] ${
                        selectedTask?.id === task.id ? 'bg-[var(--ov-primary-soft)]' : ''
                      }`}
                    >
                      <td className="px-4 py-3">
                        <button
                          type="button"
                          onClick={() => setSelectedTaskId(task.id)}
                          className="text-left font-medium text-[var(--ov-navy)] hover:underline"
                        >
                          {task.description}
                        </button>
                        <p className="text-[11px] text-[var(--ov-text-muted)]">{task.opportunityTitle}</p>
                      </td>
                      <td className="px-4 py-3 font-mono">
                        <span className="block text-[var(--ov-text)]">{task.dueDate ?? 'No date'}</span>
                        <span className="text-[11px] text-[var(--ov-text-muted)]">
                          {task.deadlineKind === 'Official' ? 'Official deadline' : 'Internal target'}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-[var(--ov-text)]">{task.priority}</td>
                      <td className="px-4 py-3 font-medium text-[var(--ov-navy)]">{task.status}</td>
                      <td className="px-4 py-3">
                        {task.status === 'Completed' || task.status === 'Cancelled' ? (
                          <Button
                            variant="secondary"
                            size="sm"
                            onClick={() => handleReopen(task)}
                          >
                            <RotateCcw className="h-3 w-3" aria-hidden="true" />
                            Reopen
                          </Button>
                        ) : (
                          <Button
                            variant="secondary"
                            size="sm"
                            onClick={() => handleComplete(task)}
                          >
                            <Check className="h-3 w-3 text-[var(--ov-teal)]" aria-hidden="true" />
                            Complete
                          </Button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
          )}
        </div>

        <aside className="lg:col-span-5">
          {selectedTask ? (
            <section aria-labelledby="selected-task-heading" className="card p-5 space-y-4">
              <div className="flex items-start justify-between gap-3 border-b border-[var(--ov-border)] pb-3">
                <div>
                  <p className="label">Task ID: {selectedTask.id}</p>
                  <h2 id="selected-task-heading" className="mt-1 text-base font-semibold text-[var(--ov-navy)]">
                    {selectedTask.description}
                  </h2>
                </div>
                <Button variant="secondary" size="sm" onClick={() => openEditForm(selectedTask)}>
                  Edit
                </Button>
              </div>

              <dl className="grid grid-cols-2 gap-3 text-xs">
                <div>
                  <dt className="label">Parent Application</dt>
                  <dd className="mt-0.5">
                    <Link to={`/applications/${selectedTask.applicationId}`} className="text-[var(--ov-primary)]">
                      {selectedTask.opportunityTitle}
                    </Link>
                  </dd>
                </div>
                <div>
                  <dt className="label">Requirement Type</dt>
                  <dd className="mt-0.5 text-[var(--ov-text)]">{selectedTask.requirementType}</dd>
                </div>
                <div>
                  <dt className="label">Due Date ({selectedTask.deadlineKind})</dt>
                  <dd className="mt-0.5 font-mono text-[var(--ov-text)]">{selectedTask.dueDate ?? '—'}</dd>
                </div>
                <div>
                  <dt className="label">Owner / Contact</dt>
                  <dd className="mt-0.5 text-[var(--ov-text)]">{selectedTask.ownerOrContact}</dd>
                </div>
                <div>
                  <dt className="label">Reminder State</dt>
                  <dd className="mt-0.5 text-[var(--ov-text)]">
                    {selectedTask.remindersSuppressed ? 'Suppressed' : 'Active'}
                  </dd>
                </div>
                <div>
                  <dt className="label">Completion Timestamp</dt>
                  <dd className="mt-0.5 font-mono text-[var(--ov-text)]">{selectedTask.completedAt ?? '—'}</dd>
                </div>
              </dl>

              {selectedTask.supportingUrl && (
                <div className="text-xs">
                  <p className="label">Supporting URL</p>
                  <a
                    href={selectedTask.supportingUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-[var(--ov-primary)] break-all"
                  >
                    {selectedTask.supportingUrl}
                  </a>
                </div>
              )}

              <div className="text-xs">
                <p className="label">Notes</p>
                <p className="mt-1 text-[var(--ov-text)]">{selectedTask.notes || 'No notes recorded.'}</p>
              </div>

              <div className="flex flex-wrap gap-2 pt-1">
                {selectedTask.status !== 'Completed' && (
                  <Button size="sm" onClick={() => handleComplete(selectedTask)}>
                    Mark Completed
                  </Button>
                )}
                {(selectedTask.status === 'Completed' || selectedTask.status === 'Cancelled') && (
                  <Button variant="secondary" size="sm" onClick={() => handleReopen(selectedTask)}>
                    Restore / Reopen
                  </Button>
                )}
                {selectedTask.status !== 'Cancelled' && (
                  <Button variant="ghost" size="sm" onClick={() => handleCancelTask(selectedTask)}>
                    <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                    Cancel Task
                  </Button>
                )}
              </div>

              <div className="border-t border-[var(--ov-border)] pt-3">
                <p className="label mb-2">Audit History</p>
                <ul className="space-y-1.5 text-xs">
                  {selectedTask.auditLog.map((a) => (
                    <li key={a.id} className="text-[var(--ov-text-muted)]">
                      <span className="font-mono text-[11px]">{a.timestamp}</span> — {a.action}
                    </li>
                  ))}
                </ul>
              </div>
            </section>
          ) : null}
        </aside>
      </div>
    </div>
  );
}
