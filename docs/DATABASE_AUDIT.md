# Opportunity Vault V2 — Database Audit

**Date:** 2026-12-18  
**Schema Inspected:** `server/prisma/schema.prisma` (`125365b`)  
**Migrations Observed:** `20260618120000_init`, `20260701120000_add_api_keys`  
**Scope:** Static Prisma schema, migration SQL, and controller/service query review. Live production DB row counts and indexes outside Prisma were not queried.

---

## 1. Current PostgreSQL Models

| Model | Columns & Constraints | V2 Assessment & Gaps |
|---|---|---|
| `User` | `id` (CUID PK), `email` (unique), `name`, `passwordHash`, `ntfyTopic`, `ntfyEnabled`, `ntfyServerUrl`, `aiProvider`, `apiKeys` (encrypted JSON string), `notifyDaysBefore` (`"[1,3,7]"` string), `createdAt` | Lacks user `timezone` (default `Asia/Jakarta`), Telegram settings, and academic profile storage. |
| `Opportunity` | `id` (CUID PK), `userId` (FK cascade), `name`, `organization`, `description`, `type` (`OpportunityType` enum, 13 values), `level`, `field`, `countries` (JSON array string), `isRemote`, `isOnline`, `deadline`, `startDate`, `duration`, `hasFee`, `feeAmount`, `funding`, `applicationLink`, `sourceUrl`, `websiteUrl`, `eligibility`, `requirements` (JSON array string), `languageReq`, `isUrgent`, `urgencyLevel`, `status` (`AppStatus` enum, 10 values), `appliedAt`, `rejectedReason`, `notes`, `rawText`, `aiExtractedData`, `notificationsSent` (JSON array string), `lastNotifiedAt`, `createdAt`, `updatedAt` | Preserves stable `Opportunity.id` for existing URLs and bookmarks. Missing `callKey`, `intake`, `canonicalUrl`, `activeTracking`, `deadlinePrecision`, `sourceZone`, `publishedDeadline`, `feeEvidence`, and unique `(userId, callKey)`. `countries`, `requirements`, and `notificationsSent` are untyped JSON strings; `hasFee` defaults to `false` even when fee status is unknown. |
| `RefreshToken` | `id` (CUID PK), `userId` (FK cascade), `token` (unique), `expiresAt` | Stores raw hex tokens rather than SHA-256 digests; no periodic cleanup of expired tokens. |

---

## 2. Current Query & Persistence Risks

1. **In-Memory Filtering & Pagination (`opportunity.controller.ts`):** `listOpportunities` fetches all rows matching `userId` and basic DB filters, then filters `country` and sorts `countries` / `daysLeft` in memory before slicing. This will degrade as opportunity volume grows.
2. **No Idempotency on Save:** `POST /api/extract/save` performs a client-checked `check-duplicate` followed by an unconditional `prisma.opportunity.create`. Concurrent clicks or retries can create duplicate records.
3. **No Task or Reminder Event Tables:** Requirements are stored as a flat JSON string array (`requirements`), and notifications track only `notificationsSent: number[]` directly on `Opportunity`, making per-task deadlines, dependencies, and atomic reminder claiming impossible without new tables.
4. **Timezone & Precision Loss:** `deadline` is a single nullable `DateTime?`, which cannot distinguish a date-only cutoff (`YYYY-MM-DD`) from an exact timestamp or preserve the official source timezone.

---

## 3. Additive V2 Target Schema (No Changes Applied in Phase 0–3)

Keep `Opportunity` as the parent entity and apply only **additive** migrations against an isolated development/staging database first:

| Model / Extension | Purpose & Key Integrity Rules |
|---|---|
| `Opportunity` additions | `intake`, `officialReference`, `canonicalUrl`, `callKey`, `activeTracking`, `deadlinePrecision` (`DATE_ONLY` / `EXACT_DATETIME` / `UNKNOWN`), `sourceZone`, `publishedDeadlineText`, `feeEvidence`. Partial unique constraint on `(userId, callKey)` for verified active records; composite index `(userId, status, deadline)`. |
| `AcademicProfile` & `Document` | `userId`, `version`, verified structured profile facts (`education`, `gpa`, `languages`, `publications`, `experience`, `nationality`, `residence`), private storage object key, document type, verification state. Never store public download links. |
| `Assessment` & `SourceEvidence` | `userId`, optional `opportunityId`, `profileVersion`, `verdict` (`ELIGIBLE`, `CONDITIONALLY_ELIGIBLE`, `NOT_ELIGIBLE`, `EXPIRED`, `UNVERIFIED`), `researchFit` (`STRONG`, `MODERATE`, `WEAK`), `provider`, `model`, `verifiedAt`, criterion-level evidence (`requirement`, `officialRule`, `matchedEvidence`, `outcome`, `sourceUrl`). |
| `ApprovalEvent` | `userId`, `assessmentId`, `decision`, `approvedAt` — required before promoting a `CONDITIONALLY_ELIGIBLE` assessment into active tracking. |
| `RequirementTask` | `id`, `userId`, `opportunityId`, `taskKey`, `title`, `status` (`NOT_STARTED`, `IN_PROGRESS`, `WAITING`, `COMPLETED`, `CANCELLED`), `deadlineType` (`OFFICIAL` / `INTERNAL`), `dueAt`, `sourceZone`, `nextAction`. Unique `(opportunityId, taskKey)`. |
| `ReminderEvent` | `id`, `userId`, `targetType`, `targetId`, `dueVersion`, `offsetDays`, `channel`, `scheduledFor`, `state`, `attemptCount`, `providerReceipt`. Unique claim key to prevent duplicate worker sends. |
| `ImportMapping` | `userId`, `sourceSystem`, `tabName`, `sourceRowId`, `targetId`, `importRunId` for idempotent one-time migration from the master Google Sheet. |

---

## 4. Migration & Rollback Safety Rules

- **Do not run destructive migrations** (`DROP`, column truncation, or rewriting existing `Opportunity.id` values).
- **Rehearse in isolated staging** with outbound notifications disabled: snapshot DB + read-only Sheet export, validate row counts, zero orphans, zero duplicate tasks/reminders on repeated dry runs.
- **Keep legacy columns** (`countries`, `requirements`, `notificationsSent`) readable until post-cutover verification closes.
