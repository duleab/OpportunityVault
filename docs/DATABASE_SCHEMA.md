# Opportunity Vault V2 — Database Schema & Migration Guide

**Schema File:** `server/prisma/schema.prisma`  
**V2 Migration:** `server/prisma/migrations/20261218000000_v2_foundation/migration.sql`  
**Strategy:** Purely additive migration preserving all V1 `User`, `Opportunity`, and `RefreshToken` rows and IDs.

---

## 1. Entity Map (18 Multi-User Entities)

| Logical Entity | Prisma Model / Table | Primary Key | Key Constraints & Indexes |
|---|---|---|---|
| `users` | `User` (`User`) | `id` (CUID) | Preserved V1 table; `email` unique. |
| `profiles` | `Profile` (`profiles`) | `id` (`UUID`) | Unique `userId`, default `Asia/Jakarta`, `profileVersion`. |
| `education` | `Education` (`education`) | `id` (`UUID`) | FK `profileId`, indexed `(userId)`, `(profileId)`. |
| `publications` | `Publication` (`publications`) | `id` (`UUID`) | FK `profileId`, indexed `(userId)`, `(profileId)`. |
| `language_evidence` | `LanguageEvidence` (`language_evidence`) | `id` (`UUID`) | FK `profileId`, stores `evidenceTier`. |
| `documents` | `Document` (`documents`) | `id` (`UUID`) | Unique `storageKey`, indexed `(userId, category)`. |
| `opportunities` | `Opportunity` (`Opportunity`) | `id` (CUID) | Preserved V1 table + nullable V2 call/timezone columns, indexed `(userId, status, deadline)`. |
| `opportunity_sources` | `OpportunitySource` (`opportunity_sources`) | `id` (`UUID`) | FK `opportunityId`, stores `retrievedAt` & `verifiedAt`. |
| `analysis_runs` | `AnalysisRun` (`analysis_runs`) | `id` (`UUID`) | Tracks `requestedProvider`, `resolvedProvider`, `model`, `verdict`, `estimatedCostUsd`. |
| `criterion_results` | `CriterionResult` (`criterion_results`) | `id` (`UUID`) | FK `analysisRunId`, criterion `outcome` & `supportingSourceUrl`. |
| `applications` | `Application` (`applications`) | `id` (`UUID`) | Unique `legacyApplicationId`, unique `(userId, officialCallKey, intake)`, indexed `(userId, status, officialDeadline)`. |
| `tasks` | `Task` (`tasks`) | `id` (`UUID`) | FK `applicationId`, unique `legacyTaskId`, indexed `(userId, status, dueDate)`. |
| `approvals` | `Approval` (`approvals`) | `id` (`UUID`) | FK `applicationId` + optional `analysisRunId`. |
| `application_status_history` | `ApplicationStatusHistory` (`application_status_history`) | `id` (`UUID`) | Immutable status transition log indexed `(applicationId, changedAt)`. |
| `reminder_schedules` | `ReminderSchedule` (`reminder_schedules`) | `id` (`UUID`) | Unique worker claim key `(userId, targetType, targetId, dueDateVersion, offsetDays, channel)`. |
| `notification_logs` | `NotificationLog` (`notification_logs`) | `id` (`UUID`) | FK `reminderScheduleId`, delivery receipt & error detail. |
| `integration_settings` | `IntegrationSetting` (`integration_settings`) | `id` (`UUID`) | Unique `userId`, Telegram & Google Sheets state. |
| `audit_events` | `AuditEvent` (`audit_events`) | `id` (`UUID`) | Indexed `(userId, createdAt)` and `(entityType, entityId)`. |

---

## 2. Migration Commands (Staging / Development Only First)

1. Validate Prisma schema and generate client:
   ```bash
   npm exec -w server -- prisma validate
   npm run prisma:generate -w server
   ```
2. Apply additive migration against an **isolated staging/dev** database (after snapshot backup):
   ```bash
   npm run prisma:deploy -w server
   ```

---

## 3. Rollback Instructions

Because `20261218000000_v2_foundation` only adds new tables and nullable columns on `Opportunity`, rolling back V2 tables leaves all V1 records (`User`, `Opportunity`, `RefreshToken`) intact:

```sql
-- Execute only on staging/target DB if rolling back V2 foundation before cutover
DROP TABLE IF EXISTS "audit_events", "integration_settings", "notification_logs",
  "reminder_schedules", "application_status_history", "approvals", "tasks",
  "applications", "criterion_results", "analysis_runs", "opportunity_sources",
  "documents", "language_evidence", "publications", "education", "profiles" CASCADE;

ALTER TABLE "Opportunity"
  DROP COLUMN IF EXISTS "canonicalUrl",
  DROP COLUMN IF EXISTS "callKey",
  DROP COLUMN IF EXISTS "intake",
  DROP COLUMN IF EXISTS "officialReference",
  DROP COLUMN IF EXISTS "sourceZone",
  DROP COLUMN IF EXISTS "deadlinePrecision",
  DROP COLUMN IF EXISTS "publishedDeadlineText",
  DROP COLUMN IF EXISTS "feeEvidence";
```
