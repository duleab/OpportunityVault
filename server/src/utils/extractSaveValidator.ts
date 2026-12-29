import { z } from 'zod';
import type { ExtractedData } from '../types/index.js';

const APP_STATUS_VALUES = [
  'SAVED',
  'PLANNING',
  'IN_PROGRESS',
  'APPLIED',
  'INTERVIEW',
  'ACCEPTED',
  'REJECTED',
  'WITHDRAWN',
  'SKIPPED',
  'EXPIRED',
] as const;

const optionalHttpUrlSchema = z
  .string()
  .trim()
  .max(2048, 'URL is too long')
  .refine(
    (val) => {
      if (!val) return true;
      try {
        const parsed = new URL(val);
        return parsed.protocol === 'http:' || parsed.protocol === 'https:';
      } catch {
        return false;
      }
    },
    { message: 'Links must be valid http or https URLs' }
  )
  .nullable()
  .optional();

const extractedFieldsSchema = z.object({
  name: z.string().trim().min(1, 'extracted.name is required').max(300, 'Opportunity name is too long'),
  organization: z.string().trim().max(300).nullable().optional(),
  description: z.string().max(10000).nullable().optional(),
  type: z.string().trim().max(64).nullable().optional(),
  level: z.string().trim().max(150).nullable().optional(),
  field: z.string().trim().max(250).nullable().optional(),
  countries: z.array(z.string().trim().max(120)).max(50).optional(),
  isRemote: z.boolean().optional(),
  isOnline: z.boolean().optional(),
  deadline: z.string().trim().max(120).nullable().optional(),
  startDate: z.string().trim().max(120).nullable().optional(),
  duration: z.string().trim().max(150).nullable().optional(),
  hasFee: z.boolean().optional(),
  feeAmount: z.string().trim().max(150).nullable().optional(),
  funding: z.string().trim().max(500).nullable().optional(),
  applicationLink: optionalHttpUrlSchema,
  sourceUrl: optionalHttpUrlSchema,
  websiteUrl: optionalHttpUrlSchema,
  eligibility: z.string().max(5000).nullable().optional(),
  requirements: z.array(z.string().max(1000)).max(100).optional(),
  languageReq: z.string().trim().max(500).nullable().optional(),
  confidence: z.number().min(0).max(1).optional(),
  status: z.enum(APP_STATUS_VALUES).optional(),
});

const userEditsSchema = extractedFieldsSchema.partial();

export const saveExtractedSchema = z.object({
  extracted: extractedFieldsSchema,
  rawText: z.string().trim().min(1, 'rawText is required').max(200_000, 'rawText exceeds maximum length'),
  userEdits: userEditsSchema.optional(),
});

export type ValidatedSaveExtractedInput = {
  extracted: ExtractedData;
  rawText: string;
  userEdits?: Record<string, unknown>;
};

export function parseSaveExtractedPayload(body: unknown): ValidatedSaveExtractedInput {
  const parsed = saveExtractedSchema.parse(body);
  return {
    extracted: parsed.extracted as unknown as ExtractedData,
    rawText: parsed.rawText,
    userEdits: parsed.userEdits as Record<string, unknown> | undefined,
  };
}
