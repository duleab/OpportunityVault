import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useAuthStore } from '../store/authStore';
import { useOpportunityStore } from '../store/opportunityStore';
import { fetchOpportunities } from '../services/opportunityService';
import {
  createInitialV2SettingsSnapshot,
  fetchV2SettingsSnapshot,
  type V2SettingsSnapshot,
} from '../services/v2SettingsService';
import { AccountSettings } from '../components/settings/AccountSettings';
import { NotificationSettings } from '../components/settings/NotificationSettings';
import { AIProviderSettings } from '../components/settings/AIProviderSettings';
import { ExportSettings } from '../components/settings/ExportSettings';

const tabs = [
  'Account',
  'Notifications',
  'AI Provider',
  'AI Usage & Cost',
  'Integration & Migration',
  'Export',
] as const;
type Tab = (typeof tabs)[number];

export function Settings() {
  const [tab, setTab] = useState<Tab>('Account');
  const accessToken = useAuthStore((s) => s.accessToken);
  const setOpportunities = useOpportunityStore((s) => s.setOpportunities);
  const [v2Snapshot, setV2Snapshot] = useState<V2SettingsSnapshot>(createInitialV2SettingsSnapshot);

  useEffect(() => {
    if (!accessToken) return;
    if (tab === 'Export') {
      fetchOpportunities(accessToken, { limit: 500 })
        .then((res) => setOpportunities(res.data))
        .catch(() => undefined);
    }
    if (tab === 'AI Usage & Cost' || tab === 'Integration & Migration') {
      fetchV2SettingsSnapshot(accessToken)
        .then(setV2Snapshot)
        .catch(() => undefined);
    }
  }, [tab, accessToken, setOpportunities]);

  return (
    <div className="space-y-6 animate-fade-in">
      <header className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between border-b border-[var(--ov-border)] pb-4">
        <div>
          <h1>Settings</h1>
          <p className="mt-0.5 text-sm text-[var(--ov-text-muted)]">
            Manage account security, AI providers, usage limits, integrations, and exports.
          </p>
        </div>
        <Link to="/notifications" className="text-xs font-medium text-[var(--ov-primary)]">
          Open Notifications & Delivery Center →
        </Link>
      </header>

      {/* Tab bar */}
      <div role="tablist" aria-label="Settings sections" className="flex flex-wrap gap-0 border-b border-[var(--ov-border)]">
        {tabs.map((t) => (
          <button
            key={t}
            type="button"
            role="tab"
            aria-selected={tab === t}
            onClick={() => setTab(t)}
            className={`px-4 py-2.5 text-sm font-medium transition-colors ${
              tab === t
                ? 'border-b-2 border-[var(--ov-primary)] text-[var(--ov-primary)]'
                : 'border-b-2 border-transparent text-[var(--ov-text-muted)] hover:text-[var(--ov-navy)]'
            }`}
          >
            {t}
          </button>
        ))}
      </div>

      {/* Tab content */}
      <div className="card p-6">
        {tab === 'Account'       && <AccountSettings />}
        {tab === 'Notifications' && <NotificationSettings />}
        {tab === 'AI Provider'   && <AIProviderSettings />}
        {tab === 'AI Usage & Cost' && (
          <div className="space-y-4">
            <h2 className="text-base font-semibold text-[var(--ov-navy)]">AI Usage & Cost Controls</h2>
            <p className="text-xs text-[var(--ov-text-muted)]">
              Status: {v2Snapshot.backendConnected ? 'Connected' : 'Pending setup'} · Usage metrics reflect actual backend records only.
            </p>
            <div className="grid gap-4 sm:grid-cols-3">
              <div className="rounded-md border border-[var(--ov-border)] p-4">
                <p className="label">Analyses Run</p>
                <p className="mt-1 text-xl font-bold font-mono text-[var(--ov-navy)]">
                  {v2Snapshot.aiUsage.totalAnalyses}
                </p>
              </div>
              <div className="rounded-md border border-[var(--ov-border)] p-4">
                <p className="label">Estimated API Spend</p>
                <p className="mt-1 text-xl font-bold font-mono text-[var(--ov-navy)]">
                  {v2Snapshot.aiUsage.estimatedSpendUsd !== null
                    ? `$${v2Snapshot.aiUsage.estimatedSpendUsd.toFixed(2)}`
                    : 'Not configured'}
                </p>
              </div>
              <div className="rounded-md border border-[var(--ov-border)] p-4">
                <p className="label">Monthly Cost Limit</p>
                <p className="mt-1 text-xl font-bold font-mono text-[var(--ov-navy)]">
                  {v2Snapshot.aiUsage.monthlyLimitUsd !== null
                    ? `$${v2Snapshot.aiUsage.monthlyLimitUsd.toFixed(2)}`
                    : 'Not configured'}
                </p>
              </div>
            </div>
            <div>
              <h3 className="text-sm font-semibold text-[var(--ov-navy)] mb-2">Failed Request History</h3>
              {v2Snapshot.aiUsage.failedRequests.length === 0 ? (
                <p className="text-xs text-[var(--ov-text-muted)]">No failed AI analysis requests recorded.</p>
              ) : (
                <ul className="divide-y divide-[var(--ov-border)] text-xs">
                  {v2Snapshot.aiUsage.failedRequests.map((f) => (
                    <li key={f.id} className="py-2">
                      <span className="font-mono">{f.timestamp}</span> · {f.provider} — {f.error}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        )}
        {tab === 'Integration & Migration' && (
          <div className="space-y-4">
            <h2 className="text-base font-semibold text-[var(--ov-navy)]">Google Sheets Integration & Migration</h2>
            <dl className="space-y-3 text-xs">
              <div>
                <dt className="label">Source Status</dt>
                <dd className="mt-0.5 font-semibold text-[var(--ov-navy)]">
                  {v2Snapshot.migration.googleSheetsStatus}
                </dd>
              </div>
              <div>
                <dt className="label">Migration Readiness</dt>
                <dd className="mt-0.5 text-[var(--ov-text)]">{v2Snapshot.migration.readinessLabel}</dd>
              </div>
              <div>
                <dt className="label">Validation Report</dt>
                <dd className="mt-0.5 text-[var(--ov-text-muted)]">
                  {v2Snapshot.migration.lastValidationSummary ?? 'No staging dry-run executed yet.'}
                </dd>
              </div>
              <div>
                <dt className="label">Last Successful Sync / Import</dt>
                <dd className="mt-0.5 font-mono text-[var(--ov-text-muted)]">
                  {v2Snapshot.migration.lastSyncAt ?? 'None'}
                </dd>
              </div>
            </dl>
          </div>
        )}
        {tab === 'Export'        && <ExportSettings />}
      </div>
    </div>
  );
}
