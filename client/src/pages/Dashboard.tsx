import { useCallback, useEffect, useMemo, useState } from 'react';
import { format } from 'date-fns';
import { RefreshCw } from 'lucide-react';
import toast from 'react-hot-toast';
import { useAuthStore } from '../store/authStore';
import { fetchOpportunities } from '../services/opportunityService';
import type { Opportunity } from '../types/opportunity.types';
import {
  computeDashboardMetrics,
  DEMO_ELIGIBILITY_REVIEWS,
  DEMO_PREPARATION_TASKS,
  deriveRecentActivityFromOpportunities,
  getUpcomingDeadlineRows,
  mapApplicationRow,
} from '../utils/dashboardMetrics';
import { StatsRow } from '../components/dashboard/StatsRow';
import { QuickAnalyzerCard } from '../components/dashboard/QuickAnalyzerCard';
import { MyApplicationsSection } from '../components/dashboard/MyApplicationsSection';
import { UpcomingDeadlines } from '../components/dashboard/DeadlineTimeline';
import { PreparationTasksSection } from '../components/dashboard/PreparationTasksSection';
import { EligibilityReviewQueue } from '../components/dashboard/EligibilityReviewQueue';
import { ActivityFeed } from '../components/dashboard/ActivityFeed';
import { Button } from '../components/ui/Button';
import { ErrorState, LoadingState } from '../components/ui/StateFeedback';

function getGreeting(): string {
  const h = new Date().getHours();
  if (h < 12) return 'Good morning';
  if (h < 17) return 'Good afternoon';
  return 'Good evening';
}

export function Dashboard() {
  const accessToken = useAuthStore((s) => s.accessToken);
  const user = useAuthStore((s) => s.user);
  const [opportunities, setOpportunities] = useState<Opportunity[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [lastRefreshedAt, setLastRefreshedAt] = useState<Date | null>(null);

  // Explicit DEMO fixtures strictly isolated from production records (backend tables pending Phase 4)
  const [showDemoFixtures, setShowDemoFixtures] = useState(false);
  const [demoTasks, setDemoTasks] = useState(DEMO_PREPARATION_TASKS);

  const loadDashboard = useCallback(async () => {
    if (!accessToken) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const opps = await fetchOpportunities(accessToken, {
        sortBy: 'updatedAt',
        sortOrder: 'desc',
        limit: 100,
      });
      setOpportunities(opps.data);
      setLastRefreshedAt(new Date());
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load dashboard data.');
    } finally {
      setLoading(false);
    }
  }, [accessToken]);

  useEffect(() => {
    void loadDashboard();
  }, [loadDashboard]);

  const metrics = useMemo(
    () => computeDashboardMetrics(opportunities, [], []),
    [opportunities]
  );

  const applicationRows = useMemo(
    () => opportunities.map((o) => mapApplicationRow(o)),
    [opportunities]
  );

  const upcomingRows = useMemo(
    () => getUpcomingDeadlineRows(opportunities),
    [opportunities]
  );

  const activityItems = useMemo(
    () => deriveRecentActivityFromOpportunities(opportunities),
    [opportunities]
  );

  const handleCompleteDemoTask = (taskId: string) => {
    setDemoTasks((prev) =>
      prev.map((t) => (t.id === taskId ? { ...t, completed: true } : t))
    );
    toast.success('Demo preview updated locally — no database record modified.');
  };

  const displayName = user?.name ?? user?.email?.split('@')[0] ?? 'Researcher';

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1>Dashboard</h1>
            <p className="text-sm text-[var(--ov-text-muted)]">Loading workspace summary…</p>
          </div>
        </div>
        <LoadingState label="Loading dashboard metrics" rows={4} />
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-fade-in">
      {/* 1. Page header */}
      <header className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b border-[var(--ov-border)] pb-4">
        <div>
          <h1>Dashboard</h1>
          <p className="mt-0.5 text-sm text-[var(--ov-text-muted)]">
            {getGreeting()}, <span className="font-medium text-[var(--ov-navy)]">{displayName}</span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <span className="text-xs text-[var(--ov-text-muted)] font-mono">
            Last refresh:{' '}
            {lastRefreshedAt ? format(lastRefreshedAt, 'dd MMM yyyy, HH:mm') : 'Not yet synced'}
          </span>
          <Button variant="secondary" size="sm" onClick={() => void loadDashboard()}>
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            Refresh
          </Button>
        </div>
      </header>

      {error && (
        <ErrorState
          title="Could not refresh opportunities"
          message={error}
          onRetry={() => void loadDashboard()}
        />
      )}

      {/* 2. Summary metrics */}
      <StatsRow
        metrics={metrics}
        demoTaskCount={showDemoFixtures ? demoTasks.filter((t) => !t.completed).length : 0}
        demoReviewCount={showDemoFixtures ? DEMO_ELIGIBILITY_REVIEWS.length : 0}
      />

      {/* 3. Quick AI Analyzer */}
      <QuickAnalyzerCard />

      {/* 4. My Applications */}
      <MyApplicationsSection rows={applicationRows} />

      {/* 5, 6, 7. Upcoming Deadlines, Preparation Tasks, Eligibility Review Queue */}
      <div className="grid gap-6 lg:grid-cols-3">
        <UpcomingDeadlines items={upcomingRows} />
        <PreparationTasksSection
          tasks={demoTasks}
          showDemo={showDemoFixtures}
          onToggleDemo={() => setShowDemoFixtures((v) => !v)}
          onToggleDemoComplete={handleCompleteDemoTask}
        />
        <EligibilityReviewQueue
          items={DEMO_ELIGIBILITY_REVIEWS}
          showDemo={showDemoFixtures}
          onToggleDemo={() => setShowDemoFixtures((v) => !v)}
        />
      </div>

      {/* 8. Recent Activity */}
      <ActivityFeed items={activityItems} />
    </div>
  );
}
