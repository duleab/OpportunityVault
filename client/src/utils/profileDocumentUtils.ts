import type { EvidenceTier } from '../types/v2.types';

export const DOCUMENT_CATEGORIES = [
  'Academic CV',
  "Bachelor's degree",
  "Master's degree",
  'Transcripts',
  'Language certificates',
  'Medium-of-instruction letters',
  'Recommendation letters',
  'Research proposals',
  'Publications',
  'Portfolio files',
] as const;

export type DocumentCategory = (typeof DOCUMENT_CATEGORIES)[number];

export interface EducationEntry {
  id: string;
  institution: string;
  degree: string;
  discipline: string;
  graduationDate: string;
  gpa: string;
  gradingScale: string;
  evidenceDocumentId: string | null;
  evidenceTier: EvidenceTier;
}

export interface PublicationEntry {
  id: string;
  title: string;
  venue: string;
  doi: string;
  authorshipRole: string;
  year: string;
}

export interface LanguageEvidenceEntry {
  id: string;
  testName: string;
  score: string;
  cefrLevel: string;
  testDate: string;
  validity: string;
  supportingDocumentId: string | null;
  evidenceTier: EvidenceTier;
}

export interface RefereeEntry {
  id: string;
  name: string;
  institution: string;
  role: string;
  email: string;
  consentStatus: 'Confirmed' | 'Pending' | 'Declined';
}

export interface AcademicProfileData {
  personal: {
    fullName: string;
    nationality: string;
    residenceCountry: string;
    contactDetails: string;
    preferredTimeZone: string;
  };
  education: EducationEntry[];
  research: {
    researchInterests: string[];
    technicalSkills: string[];
    programmingLanguages: string[];
    publications: PublicationEntry[];
    experienceSummary: string;
    portfolioLinks: string[];
  };
  languages: LanguageEvidenceEntry[];
  references: RefereeEntry[];
  aiDocumentSharingAuthorized: boolean;
  confirmedForReuse: boolean;
  updatedAt: string | null;
}

export interface PrivateDocumentVersion {
  version: number;
  uploadedAt: string;
  sizeBytes: number;
  checksumLabel: string;
}

export interface PrivateDocumentRecord {
  id: string;
  ownerId: string;
  category: DocumentCategory;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  storageKey: string; // Private object key — never a public permanent URL
  evidenceTier: EvidenceTier;
  aiTransmissionAuthorized: boolean;
  currentVersion: number;
  versions: PrivateDocumentVersion[];
  uploadedAt: string;
  isDemo?: boolean;
  /** True when the record is stored on the server (not only in this browser session). */
  persisted?: boolean;
}

export const ALLOWED_DOCUMENT_MIME_TYPES = new Set([
  'application/pdf',
  'image/png',
  'image/jpeg',
  'image/webp',
  'text/plain',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
]);

export const MAX_PRIVATE_DOCUMENT_BYTES = 15 * 1024 * 1024; // 15 MB

export function validatePrivateDocumentUpload(file: File): string | null {
  if (!ALLOWED_DOCUMENT_MIME_TYPES.has(file.type)) {
    return 'Unsupported file type. Allowed: PDF, DOCX, TXT, PNG, JPEG, or WebP.';
  }
  if (file.size <= 0 || file.size > MAX_PRIVATE_DOCUMENT_BYTES) {
    return 'Document file must be between 1 byte and 15 MB.';
  }
  return null;
}

/**
 * Strictly enforces the AI Evidence Rule:
 * Never convert EnglishScore automatically into IELTS, TOEFL, or C1 certification.
 */
export function evaluateLanguageEquivalenceGuard(entry: Pick<LanguageEvidenceEntry, 'testName' | 'cefrLevel'>): {
  canClaimIeltsOrToefl: boolean;
  canClaimC1: boolean;
  warning: string | null;
} {
  const normalized = entry.testName.trim().toLowerCase();
  if (normalized.includes('englishscore')) {
    return {
      canClaimIeltsOrToefl: false,
      canClaimC1: false,
      warning:
        'EnglishScore cannot be converted automatically into IELTS, TOEFL, or C1 certification. Upload an official IELTS/TOEFL/Cambridge certificate if required.',
    };
  }
  const isOfficialIeltsOrToefl =
    normalized.includes('ielts') || normalized.includes('toefl') || normalized.includes('cambridge');
  return {
    canClaimIeltsOrToefl: isOfficialIeltsOrToefl,
    canClaimC1: Boolean(entry.cefrLevel.trim().toUpperCase() === 'C1' && isOfficialIeltsOrToefl),
    warning: null,
  };
}

export function createEmptyAcademicProfile(name?: string | null): AcademicProfileData {
  return {
    personal: {
      fullName: name ?? '',
      nationality: '',
      residenceCountry: '',
      contactDetails: '',
      preferredTimeZone: 'Asia/Jakarta',
    },
    education: [],
    research: {
      researchInterests: [],
      technicalSkills: [],
      programmingLanguages: [],
      publications: [],
      experienceSummary: '',
      portfolioLinks: [],
    },
    languages: [],
    references: [],
    aiDocumentSharingAuthorized: false,
    confirmedForReuse: false,
    updatedAt: null,
  };
}
