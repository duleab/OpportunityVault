import { authenticatedFetch } from './api';
import type { V2TaskRecord } from '../types/v2.types';

export interface CreateOrUpdateTaskPayload {
  id?: string;
  applicationId: string;
  opportunityTitle: string;
  requirementType: string;
  description: string;
  dueDate: string | null;
  deadlineKind: 'Official' | 'Internal';
  priority: V2TaskRecord['priority'];
  status: V2TaskRecord['status'];
  ownerOrContact: string;
  supportingUrl: string | null;
  notes: string;
}

export async function fetchV2Tasks(token: string): Promise<V2TaskRecord[] | null> {
  try {
    const res = await authenticatedFetch('/v2/tasks', { method: 'GET', token });
    if (res.status === 404 || res.status === 501) return null;
    if (!res.ok) return null;
    const body = (await res.json()) as { tasks?: V2TaskRecord[] };
    return body.tasks ?? [];
  } catch {
    return null;
  }
}

export async function saveV2Task(
  token: string,
  payload: CreateOrUpdateTaskPayload
): Promise<V2TaskRecord | null> {
  const path = payload.id ? `/v2/tasks/${encodeURIComponent(payload.id)}` : '/v2/tasks';
  const method = payload.id ? 'PATCH' : 'POST';
  const res = await authenticatedFetch(path, {
    method,
    token,
    body: JSON.stringify(payload),
  });
  if (res.status === 404 || res.status === 501) return null;
  if (!res.ok) {
    const body = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(body.error ?? 'Failed to save task');
  }
  const data = (await res.json()) as { task: V2TaskRecord };
  return data.task;
}

/**
 * Persists a task status change. The returned record reflects the committed state
 * (including reminder suppression), so the UI only updates after the server confirms.
 */
export async function patchV2TaskStatus(
  token: string,
  taskId: string,
  status: V2TaskRecord['status']
): Promise<V2TaskRecord> {
  const res = await authenticatedFetch(`/v2/tasks/${encodeURIComponent(taskId)}`, {
    method: 'PATCH',
    token,
    body: JSON.stringify({ status }),
  });
  if (!res.ok) {
    const body = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(body.error ?? 'Failed to update task status');
  }
  const data = (await res.json()) as { task: V2TaskRecord };
  return data.task;
}
