import { useCallback, useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { format } from 'date-fns';
import toast from 'react-hot-toast';
import { ChevronLeft, ExternalLink, Trash2 } from 'lucide-react';
import { useAuthStore } from '../store/authStore';
import {
  deleteOpportunity,
  fetchOpportunity,
  updateOpportunity,
} from '../services/opportunityService';
import {
  buildSubmissionNote,
  DEMO_V2_APPLICATIONS,
  mapOpportunityToV2Application,
  mapV2StatusToLegacy,
  validateSubmissionTransition,
} from '../utils/applicationUtils';
import {
  V2_APPLICATION_STATUSES,
  type SubmissionEvidence,
  type V2ApplicationRecord,
  type V2ApplicationStatus,
} from '../types/v2.types';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { Select } from '../components/ui/Select';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { EmptyState, ErrorState, LoadingState } from '../components/ui/StateFeedback';

type DetailTab = 'overview' | 'requirements' | 'tasks_docs' | 'history_reminders';

export function ApplicationDetail() {
  const { id } = useParams<{ id: string }>();
  const location = useLocation();
  const navigate = useNavigate();
  const accessToken = useAuthStore((s) => s.accessToken);
  const demoFromState = (location.state as { demoRecord?: V2ApplicationRecord } | null)?.demoRecord;

  const [record, setRecord] = useState<V2ApplicationRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<DetailTab>('overview');
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);

  const [pendingStatus, setPendingStatus] = useState<V2ApplicationStatus>('Discovered');
  const [confirmationRef, setConfirmationRef] = useState('');
  const [submittedAt, setSubmittedAt] = useState('');
  const [portalUrl, setPortalUrl] = useState('');
  const [transitionError, setTransitionError] = useState<string | null>(null);
  const [savingStatus, setSavingStatus] = useState(false);

  const load = useCallback(async () => {
    if (!id) return;
    if (demoFromState && demoFromState.id === id) {
      setRecord(demoFromState);
      setPendingStatus(demoFromState.status);
      setLoading(false);
      return;
    }
    const demoFallback = DEMO_V2_APPLICATIONS.find((d) => d.id === id);
    if (demoFallback) {
      setRecord(demoFallback);
      setPendingStatus(demoFallback.status);
      setLoading(false);
      return;
    }
    if (!accessToken) {
      setLoading(false);
      setError('Authentication required to view application details.');
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await fetchOpportunity(accessToken, id);
      const mapped = mapOpportunityToV2Application(res.opportunity);
      setRecord(mapped);
      setPendingStatus(mapped.status);
      if (mapped.submissionEvidence) {
        setConfirmationRef(mapped.submissionEvidence.confirmationReference);
        setSubmittedAt(mapped.submissionEvidence.submittedAt);
        setPortalUrl(mapped.submissionEvidence.portalUrl ?? '');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load application.');
    } finally {
      setLoading(false);
    }
  }, [accessToken, demoFromState, id]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleStatusSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!record) return;

    const evidence: SubmissionEvidence | null =
      pendingStatus === 'Submitted'
        ? {
            confirmationReference: confirmationRef.trim(),
            submittedAt: submittedAt.trim(),
            portalUrl: portalUrl.trim() || undefined,
          }
        : record.submissionEvidence;

    const validationErr = validateSubmissionTransition(pendingStatus, evidence);
    if (validationErr) {
      setTransitionError(validationErr);
      return;
    }
    setTransitionError(null);

    if (record.isDemo) {
      setRecord({
        ...record,
        status: pendingStatus,
        submissionEvidence: evidence,
        timeline: [
          ...record.timeline,
          {
            id: `tl-${Date.now()}`,
            status: pendingStatus,
            changedAt: new Date().toISOString(),
            note: 'DEMO status updated locally',
          },
        ],
      });
      toast.success('DEMO preview updated locally (no database write).');
      return;
    }

    if (!accessToken) return;

    const isNewSubmissionEvidence =
      pendingStatus === 'Submitted' &&
      Boolean(evidence) &&
      evidence?.confirmationReference !== record.submissionEvidence?.confirmationReference;

    if (pendingStatus === record.status && !isNewSubmissionEvidence) {
      toast('Status unchanged — nothing was saved.', { icon: 'ℹ️' });
      return;
    }

    const nextLegacyStatus = mapV2StatusToLegacy(pendingStatus, record.legacyStatus);
    const payload: Record<string, unknown> = { status: nextLegacyStatus };
    if (isNewSubmissionEvidence && evidence) {
      // Preserve submission evidence on the existing record so it survives reloads.
      const existingNotes = record.legacyNotes?.trim() ?? '';
      payload.notes = [existingNotes, buildSubmissionNote(evidence)].filter(Boolean).join('\n');
    }

    setSavingStatus(true);
    try {
      const res = await updateOpportunity(accessToken, record.id, payload as never);
      const updated = mapOpportunityToV2Application(res.opportunity);
      setRecord({
        ...updated,
        status: pendingStatus,
        submissionEvidence: updated.submissionEvidence ?? evidence,
      });
      toast.success(`Status updated to ${pendingStatus}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Status update failed');
    } finally {
      setSavingStatus(false);
    }
  };

  const handleDelete = async () => {
    if (!record) return;
    setConfirmDeleteOpen(false);
    if (record.isDemo) {
      toast.success('DEMO preview dismissed.');
      navigate('/applications');
      return;
    }
    if (!accessToken) return;
    try {
      await deleteOpportunity(accessToken, record.id);
      toast.success('Application deleted.');
      navigate('/applications');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Delete failed.');
    }
  };

  if (loading) return <LoadingState label="Loading application details…" rows={6} />;
  if (error) return <ErrorState message={error} onRetry={() => void load()} />;
  if (!record) {
    return (
      <EmptyState
        title="Application not found"
        description="The requested application ID could not be located."
        action={
          <Link to="/applications" className="text-sm font-medium text-[var(--ov-primary)]">
            Back to My Applications
          </Link>
        }
      />
    );
  }

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          to="/applications"
          className="inline-flex items-center gap-1 text-sm text-[var(--ov-text-muted)] hover:text-[var(--ov-navy)]"
        >
          <ChevronLeft className="h-4 w-4" aria-hidden="true" />
          Back to My Applications
        </Link>

        <div className="flex items-center gap-2">
          {!record.isDemo && (
            <Link
              to={`/opportunities/${record.id}`}
              className="inline-flex min-h-[36px] items-center rounded-md border border-[var(--ov-border)] bg-[var(--ov-surface)] px-3 py-1.5 text-xs font-medium text-[var(--ov-navy)] hover:bg-[var(--ov-bg)] hover:no-underline"
            >
              Classic Opportunity View
            </Link>
          )}
          <Button variant="danger" size="sm" onClick={() => setConfirmDeleteOpen(true)}>
            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
            Delete
          </Button>
        </div>
      </div>

      {record.isDemo && (
        <div role="note" className="rounded-md border border-[var(--ov-border-strong)] bg-[var(--ov-surface)] px-4 py-2.5 text-xs text-[var(--ov-navy)]">
          <span className="font-semibold uppercase">DEMO</span> · Isolated sample record — actions do not modify production data.
        </div>
      )}

      {/* 1. Opportunity summary */}
      <section className="card p-5 space-y-2">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <p className="label">1. Opportunity Summary · ID {record.id}</p>
            <h1 className="mt-1">{record.title}</h1>
            <p className="text-sm text-[var(--ov-text-muted)]">
              {record.institution} · {record.country} · Intake: {record.intake}
            </p>
          </div>
          <div className="text-left sm:text-right">
            <p className="label">Current Status</p>
            <p className="text-sm font-semibold text-[var(--ov-navy)]">{record.status}</p>
            <p className="text-xs text-[var(--ov-text-muted)]">Call key: {record.officialCallKey}</p>
          </div>
        </div>
      </section>

      {/* Section tabs */}
      <div role="tablist" aria-label="Application detail sections" className="flex flex-wrap gap-1 border-b border-[var(--ov-border)]">
        {[
          { id: 'overview', label: 'Summary, Eligibility & Submission' },
          { id: 'requirements', label: 'Requirements & Funding' },
          { id: 'tasks_docs', label: 'Tasks, Docs & Referees' },
          { id: 'history_reminders', label: 'Timeline, Audit & Reminders' },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={activeTab === tab.id}
            onClick={() => setActiveTab(tab.id as DetailTab)}
            className={`px-4 py-2.5 text-xs font-medium border-b-2 transition-colors ${
              activeTab === tab.id
                ? 'border-[var(--ov-primary)] text-[var(--ov-primary)]'
                : 'border-transparent text-[var(--ov-text-muted)] hover:text-[var(--ov-navy)]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {activeTab === 'overview' && (
        <div className="grid gap-6 lg:grid-cols-2">
          {/* 2. Eligibility and research fit */}
          <section className="card p-5 space-y-3">
            <h2 className="text-sm font-semibold text-[var(--ov-navy)] border-b border-[var(--ov-border)] pb-2">
              2. Eligibility and Research Fit
            </h2>
            <dl className="grid grid-cols-2 gap-4 text-sm">
              <div>
                <dt className="label">Eligibility Verdict</dt>
                <dd className="mt-1 font-semibold text-[var(--ov-navy)]">{record.eligibility}</dd>
              </div>
              <div>
                <dt className="label">Research Fit</dt>
                <dd className="mt-1 font-semibold text-[var(--ov-navy)]">{record.fit}</dd>
              </div>
            </dl>
          </section>

          {/* 3 & 10. Official deadline, verification source & application link */}
          <section className="card p-5 space-y-3">
            <h2 className="text-sm font-semibold text-[var(--ov-navy)] border-b border-[var(--ov-border)] pb-2">
              3 & 10. Official Deadline, Verification & Link
            </h2>
            <dl className="space-y-2 text-xs">
              <div>
                <dt className="label">Official Deadline</dt>
                <dd className="font-mono text-[var(--ov-text)]">
                  {record.officialDeadline
                    ? `${format(new Date(record.officialDeadline), 'dd MMM yyyy')} (${record.sourceTimeZone ?? 'Timezone unverified'})`
                    : 'Not stated / not verified'}
                </dd>
              </div>
              <div>
                <dt className="label">Verification Source & Timestamp</dt>
                <dd className="text-[var(--ov-text-muted)]">
                  {record.verificationSourceUrl ?? 'No source URL'} ·{' '}
                  {record.verifiedAt ?? 'Not yet verified'}
                </dd>
              </div>
              <div>
                <dt className="label">10. Official Application Link</dt>
                <dd className="mt-1">
                  {record.officialApplicationLink ? (
                    <a
                      href={record.officialApplicationLink}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 font-medium text-[var(--ov-primary)]"
                    >
                      Open application portal
                      <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                    </a>
                  ) : (
                    <span className="text-[var(--ov-text-muted)]">Not stated</span>
                  )}
                </dd>
              </div>
            </dl>
          </section>

          {/* 11. Submission confirmation */}
          <section className="card p-5 space-y-4 lg:col-span-2">
            <div className="border-b border-[var(--ov-border)] pb-2">
              <h2 className="text-sm font-semibold text-[var(--ov-navy)]">
                11. Application Status & Submission Confirmation
              </h2>
              <p className="text-xs text-[var(--ov-text-muted)]">
                A record cannot be marked Submitted without a portal confirmation reference and timestamp.
              </p>
            </div>

            <form onSubmit={handleStatusSave} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4 items-end">
              <Select
                label="Application Status"
                value={pendingStatus}
                onChange={(e) => {
                  setPendingStatus(e.target.value as V2ApplicationStatus);
                  setTransitionError(null);
                }}
              >
                {V2_APPLICATION_STATUSES.map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </Select>

              <Input
                label="Confirmation Reference"
                value={confirmationRef}
                onChange={(e) => setConfirmationRef(e.target.value)}
                placeholder="e.g. PORTAL-2026-9041"
                disabled={pendingStatus !== 'Submitted'}
              />

              <Input
                label="Submitted Timestamp"
                type="datetime-local"
                value={submittedAt ? submittedAt.slice(0, 16) : ''}
                onChange={(e) => setSubmittedAt(e.target.value)}
                disabled={pendingStatus !== 'Submitted'}
              />

              <Button type="submit" disabled={savingStatus}>
                {savingStatus ? 'Saving…' : 'Update Status'}
              </Button>
            </form>

            {transitionError && (
              <p role="alert" className="text-xs text-[var(--ov-danger)]">
                {transitionError}
              </p>
            )}

            {record.submissionEvidence && (
              <div className="rounded-md border border-[var(--ov-border)] bg-[var(--ov-bg)] p-3 text-xs">
                <span className="font-semibold text-[var(--ov-teal)]">Confirmed Submission Evidence:</span>{' '}
                Reference <span className="font-mono">{record.submissionEvidence.confirmationReference}</span> ·{' '}
                Recorded at <span className="font-mono">{record.submissionEvidence.submittedAt}</span>
              </div>
            )}
          </section>
        </div>
      )}

      {activeTab === 'requirements' && (
        <div className="grid gap-6 lg:grid-cols-2">
          {/* 5. Evidence and mandatory requirements */}
          <section className="card p-5 space-y-3">
            <h2 className="text-sm font-semibold text-[var(--ov-navy)] border-b border-[var(--ov-border)] pb-2">
              5. Evidence and Mandatory Requirements
            </h2>
            {record.criteria.length === 0 ? (
              <p className="text-xs text-[var(--ov-text-muted)]">No structured criteria recorded yet.</p>
            ) : (
              <ul className="divide-y divide-[var(--ov-border)] text-xs">
                {record.criteria.map((c) => (
                  <li key={c.id} className="py-2.5">
                    <p className="font-semibold text-[var(--ov-navy)]">
                      {c.requirement} ({c.outcome})
                    </p>
                    <p className="text-[var(--ov-text-muted)]">Rule: {c.rule}</p>
                    <p className="text-[var(--ov-text)]">Evidence: {c.evidence}</p>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {/* 6. Funding and fees */}
          <section className="card p-5 space-y-3">
            <h2 className="text-sm font-semibold text-[var(--ov-navy)] border-b border-[var(--ov-border)] pb-2">
              6. Funding and Fees
            </h2>
            <dl className="space-y-3 text-xs">
              <div>
                <dt className="label">Funding Summary</dt>
                <dd className="text-[var(--ov-text)]">{record.fundingAmountSummary}</dd>
              </div>
              <div>
                <dt className="label">Application Fee</dt>
                <dd className="text-[var(--ov-text)]">{record.applicationFee}</dd>
              </div>
            </dl>
          </section>
        </div>
      )}

      {activeTab === 'tasks_docs' && (
        <div className="grid gap-6 lg:grid-cols-3">
          {/* 7. Preparation tasks */}
          <section className="card p-5 space-y-3">
            <h2 className="text-sm font-semibold text-[var(--ov-navy)] border-b border-[var(--ov-border)] pb-2">
              7. Preparation Tasks
            </h2>
            <p className="text-xs text-[var(--ov-text-muted)]">
              Manage tasks linked to this application in the Preparation Task Manager.
            </p>
            <Link to={`/tasks?applicationId=${encodeURIComponent(record.id)}`} className="text-xs font-medium text-[var(--ov-primary)]">
              Open Tasks for this application →
            </Link>
          </section>

          {/* 8. Required documents */}
          <section className="card p-5 space-y-3">
            <h2 className="text-sm font-semibold text-[var(--ov-navy)] border-b border-[var(--ov-border)] pb-2">
              8. Required Documents
            </h2>
            {record.requiredDocuments.length === 0 ? (
              <p className="text-xs text-[var(--ov-text-muted)]">No documents listed.</p>
            ) : (
              <ul className="divide-y divide-[var(--ov-border)] text-xs">
                {record.requiredDocuments.map((doc) => (
                  <li key={doc.id} className="py-2 flex items-center justify-between">
                    <span className="text-[var(--ov-text)]">{doc.name}</span>
                    <span className="font-medium text-[var(--ov-navy)]">{doc.status}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {/* 9. Supervisor and referee requirements */}
          <section className="card p-5 space-y-3">
            <h2 className="text-sm font-semibold text-[var(--ov-navy)] border-b border-[var(--ov-border)] pb-2">
              9. Supervisor & Referees
            </h2>
            <dl className="space-y-2 text-xs">
              <div>
                <dt className="label">Supervisor Required</dt>
                <dd className="text-[var(--ov-text)]">
                  {record.supervisorAndReferees.supervisorRequired ? 'Yes' : 'Not indicated'} ({record.supervisorAndReferees.supervisorStatus})
                </dd>
              </div>
              <div>
                <dt className="label">Referees Required</dt>
                <dd className="text-[var(--ov-text)]">
                  {record.supervisorAndReferees.refereesRequiredCount} ({record.supervisorAndReferees.refereesAssigned.join(', ') || 'None assigned'})
                </dd>
              </div>
            </dl>
          </section>
        </div>
      )}

      {activeTab === 'history_reminders' && (
        <div className="grid gap-6 lg:grid-cols-3">
          {/* 4. Application progress timeline */}
          <section className="card p-5 space-y-3">
            <h2 className="text-sm font-semibold text-[var(--ov-navy)] border-b border-[var(--ov-border)] pb-2">
              4. Application Progress Timeline
            </h2>
            <ul className="space-y-2.5 text-xs">
              {record.timeline.map((t) => (
                <li key={t.id} className="border-b border-[var(--ov-border)] pb-2 last:border-0">
                  <p className="font-semibold text-[var(--ov-navy)]">{t.status}</p>
                  <p className="text-[var(--ov-text-muted)]">{t.note}</p>
                  <p className="font-mono text-[11px] text-[var(--ov-text-dim)]">{t.changedAt}</p>
                </li>
              ))}
            </ul>
          </section>

          {/* 12. Activity and audit history */}
          <section className="card p-5 space-y-3">
            <h2 className="text-sm font-semibold text-[var(--ov-navy)] border-b border-[var(--ov-border)] pb-2">
              12. Activity & Audit History
            </h2>
            <ul className="space-y-2 text-xs">
              {record.activityHistory.map((a) => (
                <li key={a.id} className="border-b border-[var(--ov-border)] pb-2 last:border-0">
                  <p className="text-[var(--ov-text)]">{a.message}</p>
                  <p className="font-mono text-[11px] text-[var(--ov-text-muted)]">
                    {a.actor} · {a.timestamp}
                  </p>
                </li>
              ))}
            </ul>
          </section>

          {/* 13. Reminder schedule */}
          <section className="card p-5 space-y-3">
            <h2 className="text-sm font-semibold text-[var(--ov-navy)] border-b border-[var(--ov-border)] pb-2">
              13. Reminder Schedule
            </h2>
            {record.reminderSchedule.length === 0 ? (
              <p className="text-xs text-[var(--ov-text-muted)]">No reminders scheduled (no official deadline).</p>
            ) : (
              <ul className="space-y-2 text-xs">
                {record.reminderSchedule.map((r) => (
                  <li key={r.id} className="border-b border-[var(--ov-border)] pb-2 last:border-0">
                    <p className="font-medium text-[var(--ov-navy)]">{r.label}</p>
                    <p className="text-[var(--ov-text-muted)]">
                      Channel: {r.channel} · Status: {r.status}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      )}

      <ConfirmDialog
        open={confirmDeleteOpen}
        title="Delete application record"
        message={`Permanently delete "${record.title}"? Preserved history for this application will be removed.`}
        confirmLabel="Yes, delete"
        onConfirm={() => void handleDelete()}
        onCancel={() => setConfirmDeleteOpen(false)}
      />
    </div>
  );
}
