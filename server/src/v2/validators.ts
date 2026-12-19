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
  applicationId: z.string().uuid(),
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

export const profileUpsertSchema = z.object({
  personal: z.object({
    fullName: z.string().max(200).default(''),
    nationality: z.string().max(120).default(''),
    residenceCountry: z.string().max(120).default(''),
    contactDetails: z.string().max(500).default(''),
    preferredTimeZone: z.string().max(80).default('Asia/Jakarta'),
  }),
  research: z.object({
    researchInterests: z.array(z.string().max(120)).default([]),
    technicalSkills: z.array(z.string().max(120)).default([]),
    programmingLanguages: z.array(z.string().max(80)).default([]),
    experienceSummary: z.string().max(5000).default(''),
    portfolioLinks: z.array(z.string().url()).default([]),
  }),
  languages: z
    .array(
      z.object({
        testName: z.string().min(1).max(120),
        score: z.string().max(60).optional().default(''),
        cefrLevel: z.string().max(20).optional().default(''),
        evidenceTier: z.string().max(80).default('User-provided statement'),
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
