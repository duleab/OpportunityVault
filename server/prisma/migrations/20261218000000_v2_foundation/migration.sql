-- Opportunity Vault V2 Foundation Migration (Additive & Rollback-Safe)
-- Does NOT drop, truncate, or modify existing V1 User, Opportunity, or RefreshToken rows.

-- 1. Additive V2 catalog columns on existing Opportunity table
ALTER TABLE "Opportunity"
  ADD COLUMN IF NOT EXISTS "canonicalUrl" TEXT,
  ADD COLUMN IF NOT EXISTS "callKey" TEXT,
  ADD COLUMN IF NOT EXISTS "intake" TEXT,
  ADD COLUMN IF NOT EXISTS "officialReference" TEXT,
  ADD COLUMN IF NOT EXISTS "sourceZone" TEXT,
  ADD COLUMN IF NOT EXISTS "deadlinePrecision" TEXT,
  ADD COLUMN IF NOT EXISTS "publishedDeadlineText" TEXT,
  ADD COLUMN IF NOT EXISTS "feeEvidence" TEXT;

CREATE INDEX IF NOT EXISTS "Opportunity_userId_status_deadline_idx" ON "Opportunity"("userId", "status", "deadline");
CREATE INDEX IF NOT EXISTS "Opportunity_callKey_intake_idx" ON "Opportunity"("callKey", "intake");

-- 2. Profiles & Academic Evidence
CREATE TABLE IF NOT EXISTS "profiles" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "userId" TEXT NOT NULL,
  "fullName" TEXT,
  "nationality" TEXT,
  "residenceCountry" TEXT,
  "contactDetailsEncrypted" TEXT,
  "preferredTimeZone" TEXT NOT NULL DEFAULT 'Asia/Jakarta',
  "researchInterests" TEXT NOT NULL DEFAULT '[]',
  "technicalSkills" TEXT NOT NULL DEFAULT '[]',
  "programmingLanguages" TEXT NOT NULL DEFAULT '[]',
  "experienceSummary" TEXT,
  "portfolioLinks" TEXT NOT NULL DEFAULT '[]',
  "referencesJson" TEXT NOT NULL DEFAULT '[]',
  "aiDocumentSharingAuthorized" BOOLEAN NOT NULL DEFAULT false,
  "confirmedForReuse" BOOLEAN NOT NULL DEFAULT false,
  "profileVersion" INTEGER NOT NULL DEFAULT 1,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "profiles_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "profiles_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX IF NOT EXISTS "profiles_userId_key" ON "profiles"("userId");

CREATE TABLE IF NOT EXISTS "education" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "profileId" UUID NOT NULL,
  "userId" TEXT NOT NULL,
  "institution" TEXT NOT NULL,
  "degree" TEXT NOT NULL,
  "discipline" TEXT,
  "graduationDate" TIMESTAMP(3),
  "gpa" TEXT,
  "gradingScale" TEXT,
  "evidenceDocumentId" UUID,
  "evidenceTier" TEXT NOT NULL DEFAULT 'User-provided statement',
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "education_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "education_profileId_fkey" FOREIGN KEY ("profileId") REFERENCES "profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX IF NOT EXISTS "education_userId_idx" ON "education"("userId");
CREATE INDEX IF NOT EXISTS "education_profileId_idx" ON "education"("profileId");

CREATE TABLE IF NOT EXISTS "publications" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "profileId" UUID NOT NULL,
  "userId" TEXT NOT NULL,
  "title" TEXT NOT NULL,
  "venue" TEXT,
  "doi" TEXT,
  "authorshipRole" TEXT,
  "publishedYear" INTEGER,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "publications_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "publications_profileId_fkey" FOREIGN KEY ("profileId") REFERENCES "profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX IF NOT EXISTS "publications_userId_idx" ON "publications"("userId");
CREATE INDEX IF NOT EXISTS "publications_profileId_idx" ON "publications"("profileId");

CREATE TABLE IF NOT EXISTS "language_evidence" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "profileId" UUID NOT NULL,
  "userId" TEXT NOT NULL,
  "testName" TEXT NOT NULL,
  "score" TEXT,
  "cefrLevel" TEXT,
  "testDate" TIMESTAMP(3),
  "validUntil" TIMESTAMP(3),
  "supportingDocumentId" UUID,
  "evidenceTier" TEXT NOT NULL DEFAULT 'User-provided statement',
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "language_evidence_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "language_evidence_profileId_fkey" FOREIGN KEY ("profileId") REFERENCES "profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX IF NOT EXISTS "language_evidence_userId_idx" ON "language_evidence"("userId");
CREATE INDEX IF NOT EXISTS "language_evidence_profileId_idx" ON "language_evidence"("profileId");

CREATE TABLE IF NOT EXISTS "documents" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "userId" TEXT NOT NULL,
  "category" TEXT NOT NULL,
  "fileName" TEXT NOT NULL,
  "mimeType" TEXT NOT NULL,
  "sizeBytes" INTEGER NOT NULL,
  "storageKey" TEXT NOT NULL,
  "sha256Checksum" TEXT,
  "evidenceTier" TEXT NOT NULL DEFAULT 'Uploaded supporting document',
  "aiTransmissionAuthorized" BOOLEAN NOT NULL DEFAULT false,
  "version" INTEGER NOT NULL DEFAULT 1,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "documents_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "documents_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX IF NOT EXISTS "documents_storageKey_key" ON "documents"("storageKey");
CREATE INDEX IF NOT EXISTS "documents_userId_category_idx" ON "documents"("userId", "category");

-- 3. Opportunity Sources & AI Analysis Runs
CREATE TABLE IF NOT EXISTS "opportunity_sources" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "opportunityId" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "url" TEXT NOT NULL,
  "sourceTitle" TEXT,
  "retrievedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "verifiedAt" TIMESTAMP(3),
  "contentChecksum" TEXT,
  "verificationNote" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "opportunity_sources_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "opportunity_sources_opportunityId_fkey" FOREIGN KEY ("opportunityId") REFERENCES "Opportunity"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX IF NOT EXISTS "opportunity_sources_opportunityId_idx" ON "opportunity_sources"("opportunityId");
CREATE INDEX IF NOT EXISTS "opportunity_sources_userId_idx" ON "opportunity_sources"("userId");

CREATE TABLE IF NOT EXISTS "analysis_runs" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "userId" TEXT NOT NULL,
  "opportunityId" TEXT,
  "inputUrl" TEXT,
  "requestedProvider" TEXT NOT NULL,
  "resolvedProvider" TEXT,
  "model" TEXT,
  "depth" TEXT NOT NULL DEFAULT 'Standard',
  "verdict" TEXT,
  "researchFit" TEXT,
  "stagesJson" TEXT NOT NULL DEFAULT '[]',
  "verifiedAt" TIMESTAMP(3),
  "estimatedCostUsd" DOUBLE PRECISION,
  "errorMessage" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "analysis_runs_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "analysis_runs_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "analysis_runs_opportunityId_fkey" FOREIGN KEY ("opportunityId") REFERENCES "Opportunity"("id") ON DELETE SET NULL ON UPDATE CASCADE
);
CREATE INDEX IF NOT EXISTS "analysis_runs_userId_createdAt_idx" ON "analysis_runs"("userId", "createdAt");

CREATE TABLE IF NOT EXISTS "criterion_results" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "analysisRunId" UUID NOT NULL,
  "userId" TEXT NOT NULL,
  "requirement" TEXT NOT NULL,
  "officialRule" TEXT NOT NULL,
  "matchingProfileEvidence" TEXT NOT NULL,
  "outcome" TEXT NOT NULL,
  "supportingSourceUrl" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "criterion_results_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "criterion_results_analysisRunId_fkey" FOREIGN KEY ("analysisRunId") REFERENCES "analysis_runs"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX IF NOT EXISTS "criterion_results_analysisRunId_idx" ON "criterion_results"("analysisRunId");
CREATE INDEX IF NOT EXISTS "criterion_results_userId_idx" ON "criterion_results"("userId");

-- 4. Applications, Tasks, Approvals & Status History
CREATE TABLE IF NOT EXISTS "applications" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "userId" TEXT NOT NULL,
  "opportunityId" TEXT,
  "legacyApplicationId" TEXT,
  "officialCallKey" TEXT NOT NULL,
  "intake" TEXT NOT NULL DEFAULT 'default',
  "title" TEXT NOT NULL,
  "institution" TEXT,
  "country" TEXT,
  "eligibilityVerdict" TEXT NOT NULL DEFAULT 'Unverified',
  "researchFit" TEXT NOT NULL DEFAULT 'Moderate',
  "status" TEXT NOT NULL DEFAULT 'Discovered',
  "fundingSummary" TEXT,
  "applicationFee" TEXT,
  "officialDeadline" TIMESTAMP(3),
  "sourceTimeZone" TEXT,
  "sourceSpecifiedTime" BOOLEAN NOT NULL DEFAULT false,
  "officialLink" TEXT,
  "submissionConfirmed" BOOLEAN NOT NULL DEFAULT false,
  "submissionRef" TEXT,
  "submittedAt" TIMESTAMP(3),
  "submissionPortalUrl" TEXT,
  "notes" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "applications_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "applications_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "applications_opportunityId_fkey" FOREIGN KEY ("opportunityId") REFERENCES "Opportunity"("id") ON DELETE SET NULL ON UPDATE CASCADE
);
CREATE UNIQUE INDEX IF NOT EXISTS "applications_legacyApplicationId_key" ON "applications"("legacyApplicationId");
CREATE UNIQUE INDEX IF NOT EXISTS "applications_userId_officialCallKey_intake_key" ON "applications"("userId", "officialCallKey", "intake");
CREATE INDEX IF NOT EXISTS "applications_userId_status_officialDeadline_idx" ON "applications"("userId", "status", "officialDeadline");

CREATE TABLE IF NOT EXISTS "tasks" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "userId" TEXT NOT NULL,
  "applicationId" UUID NOT NULL,
  "legacyTaskId" TEXT,
  "requirementType" TEXT NOT NULL,
  "description" TEXT NOT NULL,
  "dueDate" TIMESTAMP(3),
  "deadlineKind" TEXT NOT NULL DEFAULT 'Internal',
  "status" TEXT NOT NULL DEFAULT 'Not Started',
  "priority" TEXT NOT NULL DEFAULT 'Medium',
  "ownerOrContact" TEXT,
  "supportingUrl" TEXT,
  "completedAt" TIMESTAMP(3),
  "cancelledAt" TIMESTAMP(3),
  "remindersSuppressed" BOOLEAN NOT NULL DEFAULT false,
  "notes" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "tasks_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "tasks_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "tasks_applicationId_fkey" FOREIGN KEY ("applicationId") REFERENCES "applications"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX IF NOT EXISTS "tasks_legacyTaskId_key" ON "tasks"("legacyTaskId");
CREATE INDEX IF NOT EXISTS "tasks_userId_status_dueDate_idx" ON "tasks"("userId", "status", "dueDate");
CREATE INDEX IF NOT EXISTS "tasks_applicationId_idx" ON "tasks"("applicationId");

CREATE TABLE IF NOT EXISTS "approvals" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "userId" TEXT NOT NULL,
  "applicationId" UUID NOT NULL,
  "analysisRunId" UUID,
  "decision" TEXT NOT NULL,
  "rationale" TEXT,
  "approvedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "approvals_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "approvals_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "approvals_applicationId_fkey" FOREIGN KEY ("applicationId") REFERENCES "applications"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "approvals_analysisRunId_fkey" FOREIGN KEY ("analysisRunId") REFERENCES "analysis_runs"("id") ON DELETE SET NULL ON UPDATE CASCADE
);
CREATE INDEX IF NOT EXISTS "approvals_userId_applicationId_idx" ON "approvals"("userId", "applicationId");

CREATE TABLE IF NOT EXISTS "application_status_history" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "applicationId" UUID NOT NULL,
  "userId" TEXT NOT NULL,
  "fromStatus" TEXT,
  "toStatus" TEXT NOT NULL,
  "note" TEXT,
  "changedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "application_status_history_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "application_status_history_applicationId_fkey" FOREIGN KEY ("applicationId") REFERENCES "applications"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX IF NOT EXISTS "application_status_history_applicationId_changedAt_idx" ON "application_status_history"("applicationId", "changedAt");
CREATE INDEX IF NOT EXISTS "application_status_history_userId_idx" ON "application_status_history"("userId");

-- 5. Reminders, Notification Logs, Integration Settings & Audit Events
CREATE TABLE IF NOT EXISTS "reminder_schedules" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "userId" TEXT NOT NULL,
  "targetType" TEXT NOT NULL,
  "targetId" TEXT NOT NULL,
  "dueDateVersion" TEXT NOT NULL,
  "offsetDays" INTEGER NOT NULL,
  "channel" TEXT NOT NULL,
  "scheduledFor" TIMESTAMP(3) NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'Scheduled',
  "suppressed" BOOLEAN NOT NULL DEFAULT false,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "reminder_schedules_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "reminder_schedules_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX IF NOT EXISTS "reminder_schedules_unique_claim_key" ON "reminder_schedules"("userId", "targetType", "targetId", "dueDateVersion", "offsetDays", "channel");
CREATE INDEX IF NOT EXISTS "reminder_schedules_userId_scheduledFor_status_idx" ON "reminder_schedules"("userId", "scheduledFor", "status");

CREATE TABLE IF NOT EXISTS "notification_logs" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "userId" TEXT NOT NULL,
  "reminderScheduleId" UUID NOT NULL,
  "channel" TEXT NOT NULL,
  "deliveryStatus" TEXT NOT NULL,
  "providerReceipt" TEXT,
  "errorDetail" TEXT,
  "sentAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "notification_logs_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "notification_logs_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "notification_logs_reminderScheduleId_fkey" FOREIGN KEY ("reminderScheduleId") REFERENCES "reminder_schedules"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX IF NOT EXISTS "notification_logs_userId_createdAt_idx" ON "notification_logs"("userId", "createdAt");

CREATE TABLE IF NOT EXISTS "integration_settings" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "userId" TEXT NOT NULL,
  "preferredTimeZone" TEXT NOT NULL DEFAULT 'Asia/Jakarta',
  "telegramEnabled" BOOLEAN NOT NULL DEFAULT false,
  "telegramChatRef" TEXT,
  "taskReminderDays" TEXT NOT NULL DEFAULT '[10,5,3]',
  "applicationReminderDays" TEXT NOT NULL DEFAULT '[3,0]',
  "suppressCompletedOrCancelled" BOOLEAN NOT NULL DEFAULT true,
  "monthlyAiLimitUsd" DOUBLE PRECISION,
  "googleSheetsSourceId" TEXT,
  "googleSheetsLastSyncAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "integration_settings_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "integration_settings_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX IF NOT EXISTS "integration_settings_userId_key" ON "integration_settings"("userId");

CREATE TABLE IF NOT EXISTS "audit_events" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "userId" TEXT NOT NULL,
  "entityType" TEXT NOT NULL,
  "entityId" TEXT NOT NULL,
  "action" TEXT NOT NULL,
  "metadataJson" TEXT NOT NULL DEFAULT '{}',
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "audit_events_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "audit_events_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX IF NOT EXISTS "audit_events_userId_createdAt_idx" ON "audit_events"("userId", "createdAt");
CREATE INDEX IF NOT EXISTS "audit_events_entityType_entityId_idx" ON "audit_events"("entityType", "entityId");

-- 6. Row-Level Security (RLS) Enablement for Multi-User PostgreSQL Isolation
ALTER TABLE "profiles" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "education" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "publications" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "language_evidence" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "documents" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "opportunity_sources" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "analysis_runs" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "criterion_results" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "applications" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "tasks" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "approvals" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "application_status_history" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "reminder_schedules" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "notification_logs" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "integration_settings" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "audit_events" ENABLE ROW LEVEL SECURITY;

-- Policy convention: application session sets `SET LOCAL app.current_user_id = '<userId>'`
CREATE POLICY "profiles_owner_isolation" ON "profiles" USING ("userId" = current_setting('app.current_user_id', true));
CREATE POLICY "education_owner_isolation" ON "education" USING ("userId" = current_setting('app.current_user_id', true));
CREATE POLICY "publications_owner_isolation" ON "publications" USING ("userId" = current_setting('app.current_user_id', true));
CREATE POLICY "language_evidence_owner_isolation" ON "language_evidence" USING ("userId" = current_setting('app.current_user_id', true));
CREATE POLICY "documents_owner_isolation" ON "documents" USING ("userId" = current_setting('app.current_user_id', true));
CREATE POLICY "opportunity_sources_owner_isolation" ON "opportunity_sources" USING ("userId" = current_setting('app.current_user_id', true));
CREATE POLICY "analysis_runs_owner_isolation" ON "analysis_runs" USING ("userId" = current_setting('app.current_user_id', true));
CREATE POLICY "criterion_results_owner_isolation" ON "criterion_results" USING ("userId" = current_setting('app.current_user_id', true));
CREATE POLICY "applications_owner_isolation" ON "applications" USING ("userId" = current_setting('app.current_user_id', true));
CREATE POLICY "tasks_owner_isolation" ON "tasks" USING ("userId" = current_setting('app.current_user_id', true));
CREATE POLICY "approvals_owner_isolation" ON "approvals" USING ("userId" = current_setting('app.current_user_id', true));
CREATE POLICY "status_history_owner_isolation" ON "application_status_history" USING ("userId" = current_setting('app.current_user_id', true));
CREATE POLICY "reminder_schedules_owner_isolation" ON "reminder_schedules" USING ("userId" = current_setting('app.current_user_id', true));
CREATE POLICY "notification_logs_owner_isolation" ON "notification_logs" USING ("userId" = current_setting('app.current_user_id', true));
CREATE POLICY "integration_settings_owner_isolation" ON "integration_settings" USING ("userId" = current_setting('app.current_user_id', true));
CREATE POLICY "audit_events_owner_isolation" ON "audit_events" USING ("userId" = current_setting('app.current_user_id', true));
