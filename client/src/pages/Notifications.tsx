import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { useAuthStore } from '../store/authStore';
import {
  createInitialV2SettingsSnapshot,
  fetchV2SettingsSnapshot,
  saveReminderPreferences,
  testTelegramConnection,
  type V2SettingsSnapshot,
} from '../services/v2SettingsService';
import { Button } from '../components/ui/Button';
import { Select } from '../components/ui/Select';
import { EmptyState, LoadingState } from '../components/ui/StateFeedback';

export function Notifications() {
  const accessToken = useAuthStore((s) => s.accessToken);
  const [snapshot, setSnapshot] = useState<V2SettingsSnapshot>(createInitialV2SettingsSnapshot);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [testingTelegram, setTestingTelegram] = useState(false);
  const [telegramTestMessage, setTelegramTestMessage] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!accessToken) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const data = await fetchV2SettingsSnapshot(accessToken);
      setSnapshot(data);
    } finally {
      setLoading(false);
    }
  }, [accessToken]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleSaveReminders = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!accessToken) return;
    setSaving(true);
    try {
      const res = await saveReminderPreferences(accessToken, snapshot.reminders);
      toast.success(
        res.savedOnBackend
          ? 'Reminder preferences saved.'
          : 'Preferences updated in view (backend V2 settings endpoint pending setup).'
      );
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Unable to save reminder preferences.');
    } finally {
      setSaving(false);
    }
  };

  const handleTestTelegram = async () => {
    if (!accessToken) return;
    setTestingTelegram(true);
    try {
      const res = await testTelegramConnection(accessToken);
      setTelegramTestMessage(res.message);
      if (res.delivered) toast.success(res.message);
      else toast(res.message, { icon: 'ℹ️' });
    } finally {
      setTestingTelegram(false);
    }
  };

  if (loading) return <LoadingState label="Loading notifications and delivery history…" rows={4} />;

  return (
    <div className="space-y-6 animate-fade-in">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b border-[var(--ov-border)] pb-4">
        <div>
          <h1>Notifications & Delivery</h1>
          <p className="mt-0.5 text-sm text-[var(--ov-text-muted)]">
            Manage Telegram status, task/application reminder schedules, and redacted delivery logs.
          </p>
        </div>
        <Link
          to="/settings"
          className="inline-flex min-h-[36px] items-center rounded-md border border-[var(--ov-border)] bg-[var(--ov-surface)] px-3 py-1.5 text-xs font-medium text-[var(--ov-navy)] hover:bg-[var(--ov-bg)] hover:no-underline"
        >
          All Settings
        </Link>
      </header>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* 1. Telegram Integration */}
        <section className="card p-5 space-y-4" aria-labelledby="telegram-heading">
          <div className="flex items-center justify-between border-b border-[var(--ov-border)] pb-2">
            <div>
              <h2 id="telegram-heading" className="text-base font-semibold text-[var(--ov-navy)]">
                Telegram Integration
              </h2>
              <p className="text-xs text-[var(--ov-text-muted)]">
                Server-side credentials only; bot tokens are never sent to the browser.
              </p>
            </div>
            <span className="text-xs font-semibold text-[var(--ov-navy)]">
              {snapshot.telegram.status}
            </span>
          </div>

          <dl className="grid grid-cols-2 gap-3 text-xs">
            <div>
              <dt className="label">Delivery Health</dt>
              <dd className="mt-0.5 text-[var(--ov-text)]">{snapshot.telegram.deliveryHealth}</dd>
            </div>
            <div>
              <dt className="label">Last Successful Delivery</dt>
              <dd className="mt-0.5 font-mono text-[var(--ov-text)]">
                {snapshot.telegram.lastSuccessfulDeliveryAt ?? 'None recorded'}
              </dd>
            </div>
          </dl>

          {snapshot.telegram.lastError && (
            <p role="alert" className="text-xs text-[var(--ov-danger)]">
              Error: {snapshot.telegram.lastError}
            </p>
          )}

          {telegramTestMessage && (
            <p className="text-xs text-[var(--ov-text-muted)]">{telegramTestMessage}</p>
          )}

          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" size="sm" onClick={() => void handleTestTelegram()} disabled={testingTelegram}>
              {testingTelegram ? 'Testing…' : 'Test Telegram Delivery'}
            </Button>
          </div>
          <p className="text-[11px] text-[var(--ov-text-muted)]">
            Existing Google Apps Script Telegram trigger remains untouched until explicitly migrated.
          </p>
        </section>

        {/* 2. Reminder Preferences */}
        <form onSubmit={handleSaveReminders} className="card p-5 space-y-4" aria-labelledby="reminders-heading">
          <div className="border-b border-[var(--ov-border)] pb-2">
            <h2 id="reminders-heading" className="text-base font-semibold text-[var(--ov-navy)]">
              Reminder Preferences
            </h2>
            <p className="text-xs text-[var(--ov-text-muted)]">
              Task offsets: 10, 5, 3 days · Application offsets: 3 days before & deadline day.
            </p>
          </div>

          <Select
            label="Time Zone"
            value={snapshot.reminders.timeZone}
            onChange={(e) =>
              setSnapshot((s) => ({
                ...s,
                reminders: { ...s.reminders, timeZone: e.target.value },
              }))
            }
          >
            <option value="Asia/Jakarta">Asia/Jakarta (WIB)</option>
            <option value="UTC">UTC</option>
            <option value="Europe/London">Europe/London</option>
            <option value="Europe/Zurich">Europe/Zurich</option>
          </Select>

          <div className="space-y-2 text-xs text-[var(--ov-text)]">
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={snapshot.reminders.suppressCompletedOrCancelled}
                onChange={(e) =>
                  setSnapshot((s) => ({
                    ...s,
                    reminders: { ...s.reminders, suppressCompletedOrCancelled: e.target.checked },
                  }))
                }
                className="rounded border-[var(--ov-border-strong)]"
              />
              <span>Suppress future alerts when tasks are Completed or Cancelled</span>
            </label>

            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={snapshot.reminders.notificationsEnabled}
                onChange={(e) =>
                  setSnapshot((s) => ({
                    ...s,
                    reminders: { ...s.reminders, notificationsEnabled: e.target.checked },
                  }))
                }
                className="rounded border-[var(--ov-border-strong)]"
              />
              <span>Enable scheduled deadline & preparation notifications</span>
            </label>
          </div>

          <Button type="submit" size="sm" disabled={saving}>
            {saving ? 'Saving…' : 'Save Preferences'}
          </Button>
        </form>
      </div>

      {/* 5. Notification History */}
      <section aria-labelledby="notif-history-heading" className="card">
        <div className="border-b border-[var(--ov-border)] px-5 py-3.5">
          <h2 id="notif-history-heading" className="text-base font-semibold text-[var(--ov-navy)]">
            Notification History
          </h2>
          <p className="text-xs text-[var(--ov-text-muted)]">
            Actual backend delivery receipts only — mock notifications are never reported as Sent.
          </p>
        </div>

        {snapshot.notificationHistory.length === 0 ? (
          <div className="p-4">
            <EmptyState
              title="No notification deliveries recorded"
              description="Scheduled and delivered notification logs will appear here once backend delivery receipts are enabled."
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-[var(--ov-border)] bg-[var(--ov-bg)]">
                  <th scope="col" className="px-4 py-2.5 label">Target</th>
                  <th scope="col" className="px-4 py-2.5 label">Scheduled</th>
                  <th scope="col" className="px-4 py-2.5 label">Channel</th>
                  <th scope="col" className="px-4 py-2.5 label">Status</th>
                  <th scope="col" className="px-4 py-2.5 label">Sent Time</th>
                  <th scope="col" className="px-4 py-2.5 label">Error</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--ov-border)]">
                {snapshot.notificationHistory.map((item) => (
                  <tr key={item.id}>
                    <td className="px-4 py-3 font-medium text-[var(--ov-navy)]">
                      {item.targetTitle} ({item.targetKind})
                    </td>
                    <td className="px-4 py-3 font-mono">{item.scheduledFor}</td>
                    <td className="px-4 py-3">{item.channel}</td>
                    <td className="px-4 py-3 font-medium">{item.deliveryStatus}</td>
                    <td className="px-4 py-3 font-mono">{item.sentAt ?? '—'}</td>
                    <td className="px-4 py-3 text-[var(--ov-danger)]">{item.errorDetail ?? '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
