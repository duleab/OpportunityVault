import type { PrismaClient } from '@prisma/client';
import { AppError } from '../../middleware/errorHandler.js';
import { documentRegisterSchema, profileUpsertSchema } from '../validators.js';
import { assertValidLanguageEvidence, recordAuditEvent } from './security.service.js';

export async function getUserProfile(db: PrismaClient, userId: string) {
  return db.profile.findUnique({
    where: { userId },
    include: {
      educations: true,
      publications: true,
      languageEvidences: true,
    },
  });
}

export async function upsertUserProfile(
  db: PrismaClient,
  userId: string,
  rawInput: unknown
) {
  const parsed = profileUpsertSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new AppError(400, parsed.error.issues[0]?.message ?? 'Invalid profile data');
  }
  const input = parsed.data;

  for (const lang of input.languages) {
    assertValidLanguageEvidence(lang.testName, lang.cefrLevel);
  }

  return db.$transaction(async (tx) => {
    const existing = await tx.profile.findUnique({ where: { userId } });
    const nextVersion = (existing?.profileVersion ?? 0) + 1;

    const profile = await tx.profile.upsert({
      where: { userId },
      create: {
        userId,
        fullName: input.personal.fullName,
        nationality: input.personal.nationality,
        residenceCountry: input.personal.residenceCountry,
        preferredTimeZone: input.personal.preferredTimeZone,
        researchInterests: JSON.stringify(input.research.researchInterests),
        technicalSkills: JSON.stringify(input.research.technicalSkills),
        programmingLanguages: JSON.stringify(input.research.programmingLanguages),
        experienceSummary: input.research.experienceSummary,
        portfolioLinks: JSON.stringify(input.research.portfolioLinks),
        aiDocumentSharingAuthorized: input.aiDocumentSharingAuthorized,
        confirmedForReuse: input.confirmedForReuse,
        profileVersion: 1,
      },
      update: {
        fullName: input.personal.fullName,
        nationality: input.personal.nationality,
        residenceCountry: input.personal.residenceCountry,
        preferredTimeZone: input.personal.preferredTimeZone,
        researchInterests: JSON.stringify(input.research.researchInterests),
        technicalSkills: JSON.stringify(input.research.technicalSkills),
        programmingLanguages: JSON.stringify(input.research.programmingLanguages),
        experienceSummary: input.research.experienceSummary,
        portfolioLinks: JSON.stringify(input.research.portfolioLinks),
        aiDocumentSharingAuthorized: input.aiDocumentSharingAuthorized,
        confirmedForReuse: input.confirmedForReuse,
        profileVersion: nextVersion,
      },
    });

    await recordAuditEvent(tx, {
      userId,
      entityType: 'Profile',
      entityId: profile.id,
      action: 'UPSERT',
      metadata: { profileVersion: profile.profileVersion },
    });

    return profile;
  });
}

export async function listUserDocuments(db: PrismaClient, userId: string) {
  return db.document.findMany({
    where: { userId },
    orderBy: { updatedAt: 'desc' },
  });
}

export async function registerUserDocument(
  db: PrismaClient,
  userId: string,
  rawInput: unknown
) {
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

    return doc;
  });
}

export async function deleteUserDocument(
  db: PrismaClient,
  userId: string,
  documentId: string
) {
  const existing = await db.document.findFirst({
    where: { id: documentId, userId },
  });
  if (!existing) {
    throw new AppError(404, 'Document not found');
  }
  await db.document.delete({ where: { id: existing.id } });
  return { deleted: true, id: existing.id };
}
