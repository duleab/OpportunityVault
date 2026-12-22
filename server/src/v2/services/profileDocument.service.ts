import crypto from 'crypto';
import type { Prisma, PrismaClient } from '@prisma/client';
import { AppError } from '../../middleware/errorHandler.js';
import { documentRegisterSchema, profileUpsertSchema } from '../validators.js';
import { assertValidLanguageEvidence, recordAuditEvent } from './security.service.js';
import { readUserApiKeys, writeUserApiKeys } from '../../utils/apiKeyVault.js';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

type ProfileWithRelations = Prisma.ProfileGetPayload<{
  include: { educations: true; publications: true; languageEvidences: true };
}>;

function parseJsonArray<T>(value: string | null | undefined): T[] {
  if (!value) return [];
  try {
    const parsed = JSON.parse(value) as unknown;
    return Array.isArray(parsed) ? (parsed as T[]) : [];
  } catch {
    return [];
  }
}

function toDateOrNull(value: string | undefined): Date | null {
  if (!value?.trim()) return null;
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? null : d;
}

function toDateString(value: Date | null): string {
  return value ? value.toISOString().slice(0, 10) : '';
}

/** Returns the Academic Profile in the shape the client renders (`AcademicProfileData`). */
export function serializeProfile(profile: ProfileWithRelations) {
  const contact = profile.contactDetailsEncrypted
    ? readUserApiKeys(profile.contactDetailsEncrypted).contactDetails ?? ''
    : '';

  return {
    personal: {
      fullName: profile.fullName ?? '',
      nationality: profile.nationality ?? '',
      residenceCountry: profile.residenceCountry ?? '',
      contactDetails: contact,
      preferredTimeZone: profile.preferredTimeZone,
    },
    education: profile.educations.map((e) => ({
      id: e.id,
      institution: e.institution,
      degree: e.degree,
      discipline: e.discipline ?? '',
      graduationDate: toDateString(e.graduationDate),
      gpa: e.gpa ?? '',
      gradingScale: e.gradingScale ?? '',
      evidenceDocumentId: e.evidenceDocumentId,
      evidenceTier: e.evidenceTier,
    })),
    research: {
      researchInterests: parseJsonArray<string>(profile.researchInterests),
      technicalSkills: parseJsonArray<string>(profile.technicalSkills),
      programmingLanguages: parseJsonArray<string>(profile.programmingLanguages),
      publications: profile.publications.map((p) => ({
        id: p.id,
        title: p.title,
        venue: p.venue ?? '',
        doi: p.doi ?? '',
        authorshipRole: p.authorshipRole ?? '',
        year: p.publishedYear ? String(p.publishedYear) : '',
      })),
      experienceSummary: profile.experienceSummary ?? '',
      portfolioLinks: parseJsonArray<string>(profile.portfolioLinks),
    },
    languages: profile.languageEvidences.map((l) => ({
      id: l.id,
      testName: l.testName,
      score: l.score ?? '',
      cefrLevel: l.cefrLevel ?? '',
      testDate: toDateString(l.testDate),
      validity: toDateString(l.validUntil),
      supportingDocumentId: l.supportingDocumentId,
      evidenceTier: l.evidenceTier,
    })),
    references: parseJsonArray<Record<string, unknown>>(profile.referencesJson),
    aiDocumentSharingAuthorized: profile.aiDocumentSharingAuthorized,
    confirmedForReuse: profile.confirmedForReuse,
    updatedAt: profile.updatedAt.toISOString(),
    profileVersion: profile.profileVersion,
  };
}

/** Drops rows the user added but left completely empty, so they do not fail validation. */
function dropBlankRows(raw: unknown): unknown {
  if (!raw || typeof raw !== 'object') return raw;
  const input = { ...(raw as Record<string, unknown>) };
  const filterRows = (rows: unknown, key: string) =>
    Array.isArray(rows)
      ? rows.filter((r) => r && typeof r === 'object' && String((r as Record<string, unknown>)[key] ?? '').trim())
      : rows;

  input.education = filterRows(input.education, 'institution');
  input.languages = filterRows(input.languages, 'testName');
  input.references = filterRows(input.references, 'name');

  if (input.research && typeof input.research === 'object') {
    const research = { ...(input.research as Record<string, unknown>) };
    research.publications = filterRows(research.publications, 'title');
    if (Array.isArray(research.portfolioLinks)) {
      research.portfolioLinks = research.portfolioLinks
        .map((l) => String(l ?? '').trim())
        .filter(Boolean);
    }
    input.research = research;
  }
  return input;
}

export async function getUserProfile(db: PrismaClient, userId: string) {
  const profile = await db.profile.findUnique({
    where: { userId },
    include: {
      educations: { orderBy: { createdAt: 'asc' } },
      publications: { orderBy: { createdAt: 'asc' } },
      languageEvidences: { orderBy: { createdAt: 'asc' } },
    },
  });
  return profile ? serializeProfile(profile) : null;
}

/**
 * Keeps existing child rows (matched by their UUID) so IDs stay stable,
 * creates new rows, and removes rows the user deleted.
 */
async function syncChildRows<T extends { id?: string }>(
  existingIds: string[],
  incoming: T[],
  ops: {
    update: (id: string, row: T) => Promise<unknown>;
    create: (row: T) => Promise<{ id: string }>;
    deleteMissing: (keepIds: string[]) => Promise<unknown>;
  }
) {
  const keep: string[] = [];
  for (const row of incoming) {
    if (row.id && UUID_RE.test(row.id) && existingIds.includes(row.id)) {
      await ops.update(row.id, row);
      keep.push(row.id);
    } else {
      const created = await ops.create(row);
      keep.push(created.id);
    }
  }
  await ops.deleteMissing(keep);
}

export async function upsertUserProfile(db: PrismaClient, userId: string, rawInput: unknown) {
  const parsed = profileUpsertSchema.safeParse(dropBlankRows(rawInput));
  if (!parsed.success) {
    throw new AppError(400, parsed.error.issues[0]?.message ?? 'Invalid profile data');
  }
  const input = parsed.data;

  for (const lang of input.languages) {
    assertValidLanguageEvidence(lang.testName, lang.cefrLevel);
  }

  const contactDetailsEncrypted = input.personal.contactDetails.trim()
    ? writeUserApiKeys({ contactDetails: input.personal.contactDetails.trim() })
    : null;

  const references = input.references.map((r) => ({
    ...r,
    id: r.id && r.id.trim() ? r.id : crypto.randomUUID(),
  }));

  const baseData = {
    fullName: input.personal.fullName,
    nationality: input.personal.nationality,
    residenceCountry: input.personal.residenceCountry,
    contactDetailsEncrypted,
    preferredTimeZone: input.personal.preferredTimeZone,
    researchInterests: JSON.stringify(input.research.researchInterests),
    technicalSkills: JSON.stringify(input.research.technicalSkills),
    programmingLanguages: JSON.stringify(input.research.programmingLanguages),
    experienceSummary: input.research.experienceSummary,
    portfolioLinks: JSON.stringify(input.research.portfolioLinks),
    referencesJson: JSON.stringify(references),
    aiDocumentSharingAuthorized: input.aiDocumentSharingAuthorized,
    confirmedForReuse: input.confirmedForReuse,
  };

  const profileId = await db.$transaction(async (tx) => {
    const existing = await tx.profile.findUnique({
      where: { userId },
      include: { educations: true, publications: true, languageEvidences: true },
    });

    const profile = await tx.profile.upsert({
      where: { userId },
      create: { userId, ...baseData, profileVersion: 1 },
      update: { ...baseData, profileVersion: (existing?.profileVersion ?? 0) + 1 },
    });

    await syncChildRows(existing?.educations.map((e) => e.id) ?? [], input.education, {
      update: (id, e) =>
        tx.education.update({
          where: { id },
          data: {
            institution: e.institution,
            degree: e.degree,
            discipline: e.discipline || null,
            graduationDate: toDateOrNull(e.graduationDate),
            gpa: e.gpa || null,
            gradingScale: e.gradingScale || null,
            evidenceTier: e.evidenceTier,
          },
        }),
      create: (e) =>
        tx.education.create({
          data: {
            profileId: profile.id,
            userId,
            institution: e.institution,
            degree: e.degree,
            discipline: e.discipline || null,
            graduationDate: toDateOrNull(e.graduationDate),
            gpa: e.gpa || null,
            gradingScale: e.gradingScale || null,
            evidenceTier: e.evidenceTier,
          },
        }),
      deleteMissing: (keepIds) =>
        tx.education.deleteMany({ where: { profileId: profile.id, id: { notIn: keepIds } } }),
    });

    await syncChildRows(existing?.publications.map((p) => p.id) ?? [], input.research.publications, {
      update: (id, p) =>
        tx.publication.update({
          where: { id },
          data: {
            title: p.title,
            venue: p.venue || null,
            doi: p.doi || null,
            authorshipRole: p.authorshipRole || null,
            publishedYear: /^\d{4}$/.test(p.year) ? Number(p.year) : null,
          },
        }),
      create: (p) =>
        tx.publication.create({
          data: {
            profileId: profile.id,
            userId,
            title: p.title,
            venue: p.venue || null,
            doi: p.doi || null,
            authorshipRole: p.authorshipRole || null,
            publishedYear: /^\d{4}$/.test(p.year) ? Number(p.year) : null,
          },
        }),
      deleteMissing: (keepIds) =>
        tx.publication.deleteMany({ where: { profileId: profile.id, id: { notIn: keepIds } } }),
    });

    await syncChildRows(existing?.languageEvidences.map((l) => l.id) ?? [], input.languages, {
      update: (id, l) =>
        tx.languageEvidence.update({
          where: { id },
          data: {
            testName: l.testName,
            score: l.score || null,
            cefrLevel: l.cefrLevel || null,
            testDate: toDateOrNull(l.testDate),
            validUntil: toDateOrNull(l.validity),
            evidenceTier: l.evidenceTier,
          },
        }),
      create: (l) =>
        tx.languageEvidence.create({
          data: {
            profileId: profile.id,
            userId,
            testName: l.testName,
            score: l.score || null,
            cefrLevel: l.cefrLevel || null,
            testDate: toDateOrNull(l.testDate),
            validUntil: toDateOrNull(l.validity),
            evidenceTier: l.evidenceTier,
          },
        }),
      deleteMissing: (keepIds) =>
        tx.languageEvidence.deleteMany({ where: { profileId: profile.id, id: { notIn: keepIds } } }),
    });

    await recordAuditEvent(tx, {
      userId,
      entityType: 'Profile',
      entityId: profile.id,
      action: 'UPSERT',
      metadata: { profileVersion: profile.profileVersion },
    });

    return profile.id;
  });

  const saved = await db.profile.findUnique({
    where: { id: profileId },
    include: {
      educations: { orderBy: { createdAt: 'asc' } },
      publications: { orderBy: { createdAt: 'asc' } },
      languageEvidences: { orderBy: { createdAt: 'asc' } },
    },
  });
  if (!saved) throw new AppError(500, 'Profile could not be read back after saving.');
  return serializeProfile(saved);
}

interface DocumentRow {
  id: string;
  userId: string;
  category: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  storageKey: string;
  sha256Checksum: string | null;
  evidenceTier: string;
  aiTransmissionAuthorized: boolean;
  version: number;
  createdAt: Date;
  updatedAt: Date;
}

/** Returns document metadata in the shape the client renders (`PrivateDocumentRecord`). No public URLs. */
export function serializeDocument(doc: DocumentRow) {
  return {
    id: doc.id,
    ownerId: doc.userId,
    category: doc.category,
    fileName: doc.fileName,
    mimeType: doc.mimeType,
    sizeBytes: doc.sizeBytes,
    storageKey: doc.storageKey,
    evidenceTier: doc.evidenceTier,
    aiTransmissionAuthorized: doc.aiTransmissionAuthorized,
    currentVersion: doc.version,
    versions: [
      {
        version: doc.version,
        uploadedAt: doc.updatedAt.toISOString(),
        sizeBytes: doc.sizeBytes,
        checksumLabel: doc.sha256Checksum ?? 'not recorded',
      },
    ],
    uploadedAt: doc.createdAt.toISOString(),
    persisted: true,
  };
}

export async function listUserDocuments(db: PrismaClient, userId: string) {
  const docs = await db.document.findMany({
    where: { userId },
    orderBy: { updatedAt: 'desc' },
  });
  return docs.map(serializeDocument);
}

export async function registerUserDocument(db: PrismaClient, userId: string, rawInput: unknown) {
  const parsed = documentRegisterSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new AppError(400, parsed.error.issues[0]?.message ?? 'Invalid document payload');
  }
  const input = parsed.data;
  const safeName = input.fileName.replace(/[^a-zA-Z0-9._-]/g, '_');
  const storageKey = `private/${userId}/${Date.now()}-${safeName}`;

  return db.$transaction(async (tx) => {
    const doc = await tx.document.create({
      data: {
        userId,
        category: input.category,
        fileName: input.fileName,
        mimeType: input.mimeType,
        sizeBytes: input.sizeBytes,
        storageKey,
        sha256Checksum: input.sha256Checksum ?? null,
        evidenceTier: input.evidenceTier,
        aiTransmissionAuthorized: input.aiTransmissionAuthorized,
      },
    });

    await recordAuditEvent(tx, {
      userId,
      entityType: 'Document',
      entityId: doc.id,
      action: 'REGISTER_PRIVATE_DOCUMENT',
      metadata: { category: doc.category, sizeBytes: doc.sizeBytes },
    });

    return serializeDocument(doc);
  });
}

export async function deleteUserDocument(db: PrismaClient, userId: string, documentId: string) {
  const existing = await db.document.findFirst({
    where: { id: documentId, userId },
  });
  if (!existing) {
    throw new AppError(404, 'Document not found');
  }
  await db.$transaction(async (tx) => {
    await tx.document.delete({ where: { id: existing.id } });
    await recordAuditEvent(tx, {
      userId,
      entityType: 'Document',
      entityId: existing.id,
      action: 'DELETE_PRIVATE_DOCUMENT',
      metadata: { category: existing.category },
    });
  });
  return { deleted: true, id: existing.id };
}
