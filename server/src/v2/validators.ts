import { z } from 'zod';

export const V2_STATUSES = [
  'Discovered',
  'Eligibility Review',
  'Qualified',
  'Drafting',
  'Ready for Review',
  'Approved',
  'Submitted',
  'Interview/Decision',
  'Closed',
] as const;

export const TASK_STATUSES = [
  'Not Started',
  'In Progress',
  'Waiting',
  'Completed',
  'Cancelled',
] as const;

export const TASK_PRIORITIES = ['Critical', 'High', 'Medium', 'Low'] as const;

export const ALLOWED_DOCUMENT_MIMES = new Set([
  'application/pdf',
  'image/png',
  'image/jpeg',
  'image/webp',
  'text/plain',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
]);

export const MAX_DOCUMENT_BYTES = 15 * 1024 * 1024;

export const createApplicationSchema = z.object({
  opportunityId: z.string().min(1).optional().nullable(),
  legacyApplicationId: z.string().min(1).optional().nullable(),
  officialCallKey: z.string().min(2).max(200),
  intake: z.string().min(1).max(100).default('default'),
  title: z.string().min(2).max(300),
  institution: z.string().max(250).optional().nullable(),
  country: z.string().max(150).optional().nullable(),
  eligibilityVerdict: z
    .enum(['Eligible', 'Conditionally Eligible', 'Not Eligible', 'Expired', 'Unverified'])
    .default('Unverified'),
  researchFit: z.enum(['Strong', 'Moderate', 'Weak']).default('Moderate'),
  fundingSummary: z.string().max(500).optional().nullable(),
  applicationFee: z.string().max(120).optional().nullable(),
  officialDeadline: z.string().datetime({ offset: true }).optional().nullable(),
  sourceTimeZone: z.string().max(80).optional().nullable(),
  sourceSpecifiedTime: z.boolean().default(false),
  officialLink: z.string().url().optional().nullable(),
  notes: z.string().max(4000).optional().nullable(),
});

export const updateApplicationStatusSchema = z
  .object({
    status: z.enum(V2_STATUSES),
    note: z.string().max(1000).optional(),
    submissionRef: z.string().max(200).optional(),
    submittedAt: z.string().datetime({ offset: true }).optional(),
    submissionPortalUrl: z.string().url().optional(),
  })
  .superRefine((val, ctx) => {
    if (val.status === 'Submitted') {
      if (!val.submissionRef?.trim()) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['submissionRef'],
          message: 'Submission confirmation reference is required before marking Submitted.',
        });
      }
      if (!val.submittedAt?.trim()) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['submittedAt'],
          message: 'Submission timestamp is required before marking Submitted.',
        });
      }
    }
  });

export const createTaskSchema = z.object({
  // V2 application UUID or an existing (legacy) opportunity ID owned by the user
  applicationId: z.string().min(1, 'Every task must reference a valid parent Application ID.').max(100),
  legacyTaskId: z.string().min(1).optional().nullable(),
  requirementType: z.string().min(1).max(120),
  description: z.string().min(2).max(1000),
  dueDate: z.string().optional().nullable(),
  deadlineKind: z.enum(['Official', 'Internal']).default('Internal'),
  status: z.enum(TASK_STATUSES).default('Not Started'),
  priority: z.enum(TASK_PRIORITIES).default('Medium'),
  ownerOrContact: z.string().max(200).optional().nullable(),
  supportingUrl: z.string().url().optional().nullable(),
  notes: z.string().max(4000).optional().nullable(),
});

export const updateTaskSchema = z.object({
  requirementType: z.string().min(1).max(120).optional(),
  description: z.string().min(2).max(1000).optional(),
  dueDate: z.string().optional().nullable(),
  deadlineKind: z.enum(['Official', 'Internal']).optional(),
  status: z.enum(TASK_STATUSES).optional(),
  priority: z.enum(TASK_PRIORITIES).optional(),
  ownerOrContact: z.string().max(200).optional().nullable(),
  supportingUrl: z.string().url().optional().nullable(),
  notes: z.string().max(4000).optional().nullable(),
});

const optionalText = (max: number) => z.string().max(max).optional().default('');

export const profileUpsertSchema = z.object({
  personal: z.object({
    fullName: optionalText(200),
    nationality: optionalText(120),
    residenceCountry: optionalText(120),
    contactDetails: optionalText(500),
    preferredTimeZone: z.string().max(80).default('Asia/Jakarta'),
  }),
  education: z
    .array(
      z.object({
        id: z.string().max(100).optional(),
        institution: z.string().min(1, 'Education institution is required.').max(250),
        degree: optionalText(200),
        discipline: optionalText(200),
        graduationDate: optionalText(30),
        gpa: optionalText(30),
        gradingScale: optionalText(30),
        evidenceTier: z.string().max(80).default('User-provided statement'),
      })
    )
    .default([]),
  research: z.object({
    researchInterests: z.array(z.string().max(120)).default([]),
    technicalSkills: z.array(z.string().max(120)).default([]),
    programmingLanguages: z.array(z.string().max(80)).default([]),
    experienceSummary: optionalText(5000),
    portfolioLinks: z
      .array(z.string().url('Portfolio and project links must be valid URLs (https://...).'))
      .default([]),
    publications: z
      .array(
        z.object({
          id: z.string().max(100).optional(),
          title: z.string().min(1, 'Publication title is required.').max(500),
          venue: optionalText(300),
          doi: optionalText(200),
          authorshipRole: optionalText(120),
          year: optionalText(10),
        })
      )
      .default([]),
  }),
  languages: z
    .array(
      z.object({
        id: z.string().max(100).optional(),
        testName: z.string().min(1).max(120),
        score: optionalText(60),
        cefrLevel: optionalText(20),
        testDate: optionalText(30),
        validity: optionalText(30),
        evidenceTier: z.string().max(80).default('User-provided statement'),
      })
    )
    .default([]),
  references: z
    .array(
      z.object({
        id: z.string().max(100).optional(),
        name: z.string().min(1).max(200),
        institution: optionalText(250),
        role: optionalText(200),
        email: optionalText(250),
        consentStatus: z.enum(['Confirmed', 'Pending', 'Declined']).default('Pending'),
      })
    )
    .default([]),
  aiDocumentSharingAuthorized: z.boolean().default(false),
  confirmedForReuse: z.boolean().default(false),
});

export const documentRegisterSchema = z.object({
  category: z.string().min(2).max(120),
  fileName: z.string().min(1).max(255),
  mimeType: z.string().refine((m) => ALLOWED_DOCUMENT_MIMES.has(m), {
    message: 'Unsupported document MIME type.',
  }),
  sizeBytes: z.number().int().min(1).max(MAX_DOCUMENT_BYTES),
  sha256Checksum: z.string().max(128).optional(),
  evidenceTier: z
    .enum(['Uploaded supporting document', 'Verified extracted document evidence'])
    .default('Uploaded supporting document'),
  aiTransmissionAuthorized: z.boolean().default(false),
});

export const reminderPreferencesSchema = z.object({
  timeZone: z.string().min(1).max(80).default('Asia/Jakarta'),
  taskReminderDays: z.array(z.number().int().min(0).max(90)).default([10, 5, 3]),
  applicationReminderDays: z.array(z.number().int().min(0).max(90)).default([3, 0]),
  suppressCompletedOrCancelled: z.boolean().default(true),
  notificationsEnabled: z.boolean().default(true),
});

export const analyzeRequestSchema = z
  .object({
    url: z.string().url().optional().or(z.literal('')),
    announcementText: z.string().max(50000).optional().default(''),
    attachmentName: z.string().max(255).optional(),
    provider: z.enum(['OpenAI', 'Gemini', 'Automatic']).default('Automatic'),
    depth: z.enum(['Standard', 'Detailed']).default('Standard'),
  })
  .refine(
    (data) => Boolean(data.url?.trim() || data.announcementText.trim() || data.attachmentName),
    { message: 'Provide an official URL, announcement text, or attachment.' }
  );
