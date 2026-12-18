import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { format } from 'date-fns';
import toast from 'react-hot-toast';
import { Download, LayoutGrid, Table as TableIcon } from 'lucide-react';
import { useAuthStore } from '../store/authStore';
import { exportFromServer, fetchOpportunities } from '../services/opportunityService';
import type { Opportunity } from '../types/opportunity.types';
import {
  DEMO_V2_APPLICATIONS,
  filterAndSortApplications,
  mapOpportunityToV2Application,
  type ApplicationFilterCriteria,
} from '../utils/applicationUtils';
import {
  V2_APPLICATION_STATUSES,
  type V2ApplicationRecord,
  type V2ApplicationStatus,
} from '../types/v2.types';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { Select } from '../components/ui/Select';
import { Pagination } from '../components/ui/Pagination';
import { EmptyState, ErrorState, LoadingState } from '../components/ui/StateFeedback';

const ELIGIBILITY_OPTIONS = [
  'Eligible',
  'Conditionally Eligible',
  'Not Eligible',
  'Expired',
  'Unverified',
];
const FIT_OPTIONS = ['Strong', 'Moderate', 'Weak'];

export function Applications() {
  const accessToken = useAuthStore((s) => s.accessToken);
  const [rawOpportunities, setRawOpportunities] = useState<Opportunity[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showDemo, setShowDemo] = useState(false);
  const [viewMode, setViewMode] = useState<'table' | 'kanban'>('table');
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(20);

  const [filters, setFilters] = useState<ApplicationFilterCriteria>({
    search: '',
    country: '',
    eligibility: '',
    fit: '',
    funding: '',
    status: '',
    deadlineFilter: '',
    sortBy: 'deadline',
    sortOrder: 'asc',
  });

  const load = useCallback(async () => {
    if (!accessToken) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await fetchOpportunities(accessToken, { limit: 100 });
      setRawOpportunities(res.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load applications.');
    } finally {
      setLoading(false);
    }
  }, [accessToken]);

  useEffect(() => {
    void load();
  }, [load]);

  const records: V2ApplicationRecord[] = useMemo(() => {
    if (showDemo) return DEMO_V2_APPLICATIONS;
    return rawOpportunities.map((opp) => mapOpportunityToV2Application(opp));
  }, [rawOpportunities, showDemo]);

  const filtered = useMemo(
    () => filterAndSortApplications(records, filters),
    [records, filters]
  );

  const totalPages = Math.max(1, Math.ceil(filtered.length / limit));
  const safePage = Math.min(page, totalPages);
  const paginated = useMemo(
    () => filtered.slice((safePage - 1) * limit, safePage * limit),
    [filtered, safePage, limit]
  );

  const updateFilter = <K extends keyof ApplicationFilterCriteria>(
    key: K,
    value: ApplicationFilterCriteria[K]
  ) => {
    setPage(1);
    setFilters((prev) => ({ ...prev, [key]: value }));
  };

  const handleExport = async (formatType: 'csv' | 'json') => {
    if (showDemo) {
      toast('Demo records are excluded from production exports.', { icon: 'ℹ️' });
      return;
    }
    try {
      if (accessToken) {
        const blob = (await exportFromServer(accessToken, formatType)) as Blob;
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `applications.${formatType}`;
        a.click();
        URL.revokeObjectURL(url);
        toast.success(`Exported ${formatType.toUpperCase()}`);
        return;
      }
    } catch {
      // Fallback to client-side JSON/CSV of currently loaded real records
    }
    const content =
      formatType === 'json'
        ? JSON.stringify(filtered, null, 2)
        : [
            'id,title,institution,country,eligibility,fit,funding,officialDeadline,daysRemaining,status,nextAction',
            ...filtered.map((r) =>
              [
                r.id,
                r.title,
                r.institution,
                r.country,
                r.eligibility,
                r.fit,
                r.funding,
                r.officialDeadline ?? '',
                r.daysRemaining ?? '',
                r.status,
                r.nextAction,
              ]
                .map((v) => `"${String(v).replace(/"/g, '""')}"`)
                .join(',')
            ),
          ].join('\n');
    const blob = new Blob([content], { type: formatType === 'json' ? 'application/json' : 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `applications.${formatType}`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success(`Exported ${formatType.toUpperCase()}`);
  };

  const kanbanGroups = useMemo(() => {
    const groups: Record<V2ApplicationStatus, V2ApplicationRecord[]> = {
      Discovered: [],
      'Eligibility Review': [],
      Qualified: [],
      Drafting: [],
      'Ready for Review': [],
      Approved: [],
      Submitted: [],
      'Interview/Decision': [],
      Closed: [],
    };
    for (const app of filtered) {
      groups[app.status].push(app);
    }
    return groups;
  }, [filtered]);

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header */}
      <header className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b border-[var(--ov-border)] pb-4">
        <div>
          <div className="flex items-center gap-2">
            <h1>My Applications</h1>
            {showDemo && (
              <span className="border border-[var(--ov-border-strong)] px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-[var(--ov-text-muted)]">
                DEMO
              </span>
            )}
          </div>
          <p className="mt-0.5 text-sm text-[var(--ov-text-muted)]">
            Track verified eligibility separately from application progress stages.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="secondary"
            size="sm"
            onClick={() => setShowDemo((v) => !v)}
          >
            {showDemo ? 'Show real records' : 'Inspect DEMO record'}
          </Button>
          <Button variant="secondary" size="sm" onClick={() => void handleExport('csv')}>
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            Export CSV
          </Button>
          <Button variant="secondary" size="sm" onClick={() => void handleExport('json')}>
            Export JSON
          </Button>
          <Link
            to="/analyze"
            className="inline-flex min-h-[36px] items-center rounded-md bg-[var(--ov-primary)] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[var(--ov-primary-hover)] hover:no-underline"
          >
            Analyze New
          </Link>
        </div>
      </header>

      {/* Filters & View Switcher */}
      <section aria-label="Application filters" className="card p-4 space-y-4">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Input
            label="Search opportunity or institution"
            value={filters.search}
            onChange={(e) => updateFilter('search', e.target.value)}
            placeholder="Search title or university…"
          />
          <Input
            label="Country"
            value={filters.country}
            onChange={(e) => updateFilter('country', e.target.value)}
            placeholder="e.g. Germany, Switzerland"
          />
          <Input
            label="Funding"
            value={filters.funding}
            onChange={(e) => updateFilter('funding', e.target.value)}
            placeholder="e.g. Full, stipend, CHF"
          />
          <Select
            label="Deadline"
            value={filters.deadlineFilter}
            onChange={(e) =>
              updateFilter('deadlineFilter', e.target.value as ApplicationFilterCriteria['deadlineFilter'])
            }
          >
            <option value="">All deadlines</option>
            <option value="upcoming_7">Due within 7 days</option>
            <option value="upcoming_30">Due within 30 days</option>
            <option value="has_deadline">Has official deadline</option>
            <option value="expired">Expired / past</option>
          </Select>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5 items-end">
          <Select
            label="Eligibility"
            value={filters.eligibility}
            onChange={(e) => updateFilter('eligibility', e.target.value)}
          >
            <option value="">All eligibility verdicts</option>
            {ELIGIBILITY_OPTIONS.map((opt) => (
              <option key={opt} value={opt}>{opt}</option>
            ))}
          </Select>

          <Select
            label="Research Fit"
            value={filters.fit}
            onChange={(e) => updateFilter('fit', e.target.value)}
          >
            <option value="">All fit levels</option>
            {FIT_OPTIONS.map((opt) => (
              <option key={opt} value={opt}>{opt}</option>
            ))}
          </Select>

          <Select
            label="Application Status"
            value={filters.status}
            onChange={(e) => updateFilter('status', e.target.value)}
          >
            <option value="">All statuses</option>
            {V2_APPLICATION_STATUSES.map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </Select>

          <Select
            label="Sort By"
            value={`${filters.sortBy}:${filters.sortOrder}`}
            onChange={(e) => {
              const [sortBy, sortOrder] = e.target.value.split(':') as [
                ApplicationFilterCriteria['sortBy'],
                ApplicationFilterCriteria['sortOrder'],
              ];
              setFilters((prev) => ({ ...prev, sortBy, sortOrder }));
            }}
          >
            <option value="deadline:asc">Deadline (Soonest)</option>
            <option value="deadline:desc">Deadline (Latest)</option>
            <option value="title:asc">Title (A–Z)</option>
            <option value="status:asc">Status (A–Z)</option>
            <option value="eligibility:asc">Eligibility</option>
            <option value="fit:asc">Research Fit</option>
          </Select>

          <div className="flex items-center justify-end gap-1.5">
            <Button
              variant={viewMode === 'table' ? 'primary' : 'secondary'}
              size="sm"
              aria-pressed={viewMode === 'table'}
              onClick={() => setViewMode('table')}
            >
              <TableIcon className="h-3.5 w-3.5" aria-hidden="true" />
              Table
            </Button>
            <Button
              variant={viewMode === 'kanban' ? 'primary' : 'secondary'}
              size="sm"
              aria-pressed={viewMode === 'kanban'}
              onClick={() => setViewMode('kanban')}
            >
              <LayoutGrid className="h-3.5 w-3.5" aria-hidden="true" />
              Kanban
            </Button>
          </div>
        </div>
      </section>

      {error && <ErrorState message={error} onRetry={() => void load()} />}

      {loading ? (
        <LoadingState label="Loading applications…" rows={5} />
      ) : filtered.length === 0 ? (
        <EmptyState
          title="No matching applications"
          description="Adjust your filters or analyze a new opportunity to start tracking."
          action={
            <Link
              to="/analyze"
              className="inline-flex min-h-[38px] items-center rounded-md bg-[var(--ov-primary)] px-4 py-2 text-xs font-semibold text-white hover:no-underline"
            >
              Open AI Analyzer
            </Link>
          }
        />
      ) : viewMode === 'kanban' ? (
        <section aria-label="Applications Kanban board" className="grid gap-4 md:grid-cols-3 xl:grid-cols-5">
          {V2_APPLICATION_STATUSES.map((stage) => (
            <div key={stage} className="card p-3 space-y-2.5 bg-[var(--ov-bg)]">
              <div className="flex items-center justify-between border-b border-[var(--ov-border)] pb-2">
                <h2 className="text-xs font-semibold text-[var(--ov-navy)]">{stage}</h2>
                <span className="font-mono text-xs text-[var(--ov-text-muted)]">
                  {kanbanGroups[stage].length}
                </span>
              </div>
              {kanbanGroups[stage].length === 0 ? (
                <p className="py-4 text-center text-xs text-[var(--ov-text-dim)]">Empty</p>
              ) : (
                <ul className="space-y-2">
                  {kanbanGroups[stage].map((app) => (
                    <li key={app.id} className="card p-3 space-y-1">
                      <Link
                        to={`/applications/${app.id}`}
                        state={app.isDemo ? { demoRecord: app } : undefined}
                        className="block text-xs font-semibold text-[var(--ov-navy)]"
                      >
                        {app.title}
                      </Link>
                      <p className="text-[11px] text-[var(--ov-text-muted)]">{app.institution}</p>
                      <p className="text-[11px] text-[var(--ov-text)]">
                        {app.eligibility} · Fit: {app.fit}
                      </p>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          ))}
        </section>
      ) : (
        <section aria-label="Applications table" className="card">
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left text-sm border-collapse">
              <thead>
                <tr className="border-b border-[var(--ov-border)] bg-[var(--ov-bg)]">
                  <th scope="col" className="px-4 py-2.5 label">Opportunity / Institution</th>
                  <th scope="col" className="px-4 py-2.5 label">Country</th>
                  <th scope="col" className="px-4 py-2.5 label">Eligibility</th>
                  <th scope="col" className="px-4 py-2.5 label">Fit</th>
                  <th scope="col" className="px-4 py-2.5 label">Funding</th>
                  <th scope="col" className="px-4 py-2.5 label">Official Deadline</th>
                  <th scope="col" className="px-4 py-2.5 label">Days Remaining</th>
                  <th scope="col" className="px-4 py-2.5 label">Application Status</th>
                  <th scope="col" className="px-4 py-2.5 label">Next Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--ov-border)]">
                {paginated.map((app) => (
                  <tr key={app.id} className="hover:bg-[var(--ov-bg)] transition-colors">
                    <td className="px-4 py-3">
                      <Link
                        to={`/applications/${app.id}`}
                        state={app.isDemo ? { demoRecord: app } : undefined}
                        className="font-medium text-[var(--ov-navy)]"
                      >
                        {app.title}
                      </Link>
                      <p className="text-xs text-[var(--ov-text-muted)]">{app.institution}</p>
                    </td>
                    <td className="px-4 py-3 text-xs text-[var(--ov-text)]">{app.country}</td>
                    <td className="px-4 py-3 text-xs font-medium text-[var(--ov-navy)]">{app.eligibility}</td>
                    <td className="px-4 py-3 text-xs text-[var(--ov-text)]">{app.fit}</td>
                    <td className="px-4 py-3 text-xs text-[var(--ov-text)]">{app.funding}</td>
                    <td className="px-4 py-3 text-xs font-mono text-[var(--ov-text)]">
                      {app.officialDeadline ? format(new Date(app.officialDeadline), 'dd MMM yyyy') : 'Not stated'}
                    </td>
                    <td className="px-4 py-3 text-xs font-mono tabular-nums text-[var(--ov-navy)]">
                      {app.daysRemaining === null
                        ? '—'
                        : app.daysRemaining < 0
                          ? `Expired (${Math.abs(app.daysRemaining)}d ago)`
                          : `${app.daysRemaining}d`}
                    </td>
                    <td className="px-4 py-3 text-xs font-medium text-[var(--ov-text)]">{app.status}</td>
                    <td className="px-4 py-3 text-xs text-[var(--ov-text-muted)]">{app.nextAction}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Mobile compact list */}
          <ul className="divide-y divide-[var(--ov-border)] md:hidden">
            {paginated.map((app) => (
              <li key={app.id} className="p-4 space-y-1.5">
                <Link
                  to={`/applications/${app.id}`}
                  state={app.isDemo ? { demoRecord: app } : undefined}
                  className="text-sm font-semibold text-[var(--ov-navy)]"
                >
                  {app.title}
                </Link>
                <p className="text-xs text-[var(--ov-text-muted)]">
                  {app.institution} · {app.country}
                </p>
                <p className="text-xs text-[var(--ov-text)]">
                  Eligibility: {app.eligibility} · Status: {app.status} · Fit: {app.fit}
                </p>
                <p className="text-xs text-[var(--ov-text-muted)]">Next: {app.nextAction}</p>
              </li>
            ))}
          </ul>

          <div className="px-4 pb-4">
            <Pagination
              page={safePage}
              totalPages={totalPages}
              total={filtered.length}
              limit={limit}
              onPageChange={setPage}
              onLimitChange={(l) => {
                setLimit(l);
                setPage(1);
              }}
            />
          </div>
        </section>
      )}
    </div>
  );
}
