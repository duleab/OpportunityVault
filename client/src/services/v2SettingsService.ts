import { authenticatedFetch } from './api';

export type IntegrationStatus = 'Connected' | 'Not configured' | 'Pending setup' | 'Error';

export interface TelegramIntegrationState {
  status: IntegrationStatus;
  botUsername?: string | null;
  deliveryHealth: 'Healthy' | 'Degraded' | 'Unknown';
  lastSuccessfulDeliveryAt: string | null;
  lastError: string | null;
}

export interface ReminderPreferencesState {
  timeZone: string;
  taskReminderDays: number[];         // e.g. [10, 5, 3]
  applicationReminderDays: number[];  // e.g. [3, 0]
  suppressCompletedOrCancelled: boolean;
  notificationsEnabled: boolean;
}

export interface AIUsageSummary {
  totalAnalyses: number;
  estimatedSpendUsd: number | null;
  monthlyLimitUsd: number | null;
  alertsEnabled: boolean;
  failedRequests: {
    id: string;
    provider: string;
    timestamp: string;
    error: string;
  }[];
}

export interface NotificationHistoryEntry {
  id: string;
  targetTitle: string;
  targetKind: 'Application' | 'Task';
  scheduledFor: string;
  channel: 'Telegram' | 'ntfy' | 'In-App';
  deliveryStatus: 'Scheduled' | 'Delivered' | 'Failed' | 'Suppressed';
  sentAt: string | null;
  errorDetail: string | null;
}

export interface MigrationIntegrationState {
  googleSheetsStatus: IntegrationStatus;
  readinessLabel: string;
  lastValidationSummary: string | null;
  lastSyncAt: string | null;
}

export interface V2SettingsSnapshot {
  telegram: TelegramIntegrationState;
  reminders: ReminderPreferencesState;
  aiPreferences: {
    primaryProvider: 'OpenAI' | 'Gemini' | 'Automatic';
    fallbackEnabled: boolean;
    crossCheckEnabled: boolean;
    modelOverride: string;
  };
  aiUsage: AIUsageSummary;
  notificationHistory: NotificationHistoryEntry[];
  migration: MigrationIntegrationState;
  auditHistory: {
    id: string;
    timestamp: string;
    event: string;
  }[];
  backendConnected: boolean;
}

export function createInitialV2SettingsSnapshot(): V2SettingsSnapshot {
  return {
    telegram: {
      status: 'Not configured',
      deliveryHealth: 'Unknown',
      lastSuccessfulDeliveryAt: null,
      lastError: null,
    },
    reminders: {
      timeZone: 'Asia/Jakarta',
      taskReminderDays: [10, 5, 3],
      applicationReminderDays: [3, 0],
      suppressCompletedOrCancelled: true,
      notificationsEnabled: true,
    },
    aiPreferences: {
      primaryProvider: 'Automatic',
      fallbackEnabled: false,
      crossCheckEnabled: false,
      modelOverride: '',
    },
    aiUsage: {
      totalAnalyses: 0,
      estimatedSpendUsd: null,
      monthlyLimitUsd: null,
      alertsEnabled: true,
      failedRequests: [],
    },
    notificationHistory: [],
    migration: {
      googleSheetsStatus: 'Pending setup',
      readinessLabel: 'Master Google Sheet remains authoritative until staged rehearsal approval.',
      lastValidationSummary: null,
      lastSyncAt: null,
    },
    auditHistory: [],
    backendConnected: false,
  };
}

export async function fetchV2SettingsSnapshot(token: string): Promise<V2SettingsSnapshot> {
  try {
    const res = await authenticatedFetch('/v2/settings', { method: 'GET', token });
    if (!res.ok) return createInitialV2SettingsSnapshot();
    const data = (await res.json()) as Partial<V2SettingsSnapshot>;
    return {
      ...createInitialV2SettingsSnapshot(),
      ...data,
      backendConnected: true,
    };
  } catch {
    return createInitialV2SettingsSnapshot();
  }
}

export async function saveReminderPreferences(
  token: string,
  reminders: ReminderPreferencesState
): Promise<{ savedOnBackend: boolean; reminders: ReminderPreferencesState }> {
  const res = await authenticatedFetch('/v2/settings/reminders', {
    method: 'PUT',
    token,
    body: JSON.stringify(reminders),
  });
  if (res.status === 404 || res.status === 501) {
    return { savedOnBackend: false, reminders };
  }
  if (!res.ok) {
    const body = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(body.error ?? 'Failed to save reminder preferences');
  }
  const data = (await res.json()) as { reminders: ReminderPreferencesState };
  return { savedOnBackend: true, reminders: data.reminders };
}

export async function testTelegramConnection(
  token: string
): Promise<{ delivered: boolean; message: string }> {
  const res = await authenticatedFetch('/v2/notifications/telegram/test', {
    method: 'POST',
    token,
  });
  if (res.status === 404 || res.status === 501) {
    return {
      delivered: false,
      message: 'Telegram backend integration is pending setup (no message sent).',
    };
  }
  if (!res.ok) {
    const body = (await res.json().catch(() => ({}))) as { error?: string };
    return { delivered: false, message: body.error ?? 'Telegram test failed.' };
  }
  const data = (await res.json()) as { delivered?: boolean; message?: string };
  return {
    delivered: Boolean(data.delivered),
    message: data.message ?? 'Telegram response received.',
  };
}
