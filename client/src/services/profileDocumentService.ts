import { authenticatedFetch } from './api';
import type { AcademicProfileData, PrivateDocumentRecord } from '../utils/profileDocumentUtils';

export async function fetchAcademicProfile(token: string): Promise<AcademicProfileData | null> {
  try {
    const res = await authenticatedFetch('/v2/profile', { method: 'GET', token });
    if (!res.ok) return null;
    const data = (await res.json()) as { profile?: AcademicProfileData };
    return data.profile ?? null;
  } catch {
    return null;
  }
}

export async function saveAcademicProfile(
  token: string,
  profile: AcademicProfileData
): Promise<AcademicProfileData | null> {
  const res = await authenticatedFetch('/v2/profile', {
    method: 'PUT',
    token,
    body: JSON.stringify(profile),
  });
  if (res.status === 404 || res.status === 501) return null;
  if (!res.ok) {
    const body = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(body.error ?? 'Failed to save academic profile');
  }
  const data = (await res.json()) as { profile: AcademicProfileData };
  return data.profile;
}

export async function fetchPrivateDocuments(token: string): Promise<PrivateDocumentRecord[] | null> {
  try {
    const res = await authenticatedFetch('/v2/documents', { method: 'GET', token });
    if (!res.ok) return null;
    const data = (await res.json()) as { documents?: PrivateDocumentRecord[] };
    return data.documents ?? [];
  } catch {
    return null;
  }
}

export async function deletePrivateDocument(token: string, documentId: string): Promise<void> {
  const res = await authenticatedFetch(`/v2/documents/${encodeURIComponent(documentId)}`, {
    method: 'DELETE',
    token,
  });
  if (!res.ok) {
    const body = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(body.error ?? 'Failed to delete document');
  }
}
