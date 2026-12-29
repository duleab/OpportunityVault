# Opportunity Vault V2 — Progress Log

## Completed Milestones (2026-12-18 / 2026-12-19)

### Phase 0 — Repository Audit & Planning (`54af8db`)
- Fast-forwarded local `main` from `3935b1b` to `origin/main` (`125365b`) and verified Prisma generation, Vitest, and monorepo builds.
- Created `docs/ARCHITECTURE_AUDIT.md`, `docs/FEATURE_INVENTORY.md`, `docs/DATABASE_AUDIT.md`, `docs/SECURITY_RISKS.md`, and `docs/V2_IMPLEMENTATION_PLAN.md`.

### Phase 1 — Shared Design System & Responsive Application Shell (`34b0cec`, `5447b0f`, `0ec7ce1`)
- Created `docs/DESIGN_SYSTEM.md`, CSS-variable design tokens (`client/src/index.css`, `client/tailwind.config.js`), accessible UI primitives, responsive `AppShell`, collapsible `Sidebar`, `TopBar` account menu, mobile navigation bar, and lazy-loaded route splitting.

### Phase 2 — V2 Dashboard (`1d3e752`)
- Implemented all 8 V2 Dashboard sections (`Dashboard.tsx`, `StatsRow`, `QuickAnalyzerCard`, `MyApplicationsSection`, `DeadlineTimeline`, `PreparationTasksSection`, `EligibilityReviewQueue`, `ActivityFeed`) and pure metric/deadline helpers (`dashboardMetrics.ts`).

### Phase 3 — V2 AI Analyzer UI (`/analyze`) (`da7053a`)
- Implemented typed contracts (`analyzer.types.ts`, `analyzerService.ts`), `AnalyzerForm`, backend-confirmed 6-stage `AnalyzerProgress`, structured report sections A–I (`AnalyzerResult`), cancellation/retry, and explicit `DEMO` verdict previews.

### Phase 4 — Applications, Details, Tasks, Calendar, Profile, Documents, Notifications & Settings (`7af6736`, `b43e788`, `0a35000`, `19fe43a`, `0a35000`)
- Implemented `/applications` (Table + Kanban, filters, pagination, export) and `/applications/:id` (13 sections, submission evidence guard, delete confirmation).
- Implemented `/tasks` (parent application linkage, official vs internal deadline guard, completion/reopen audit & reminder suppression).
- Implemented `/calendar` (`Asia/Jakarta` default, preserved source date/time/timezone without inventing `23:59`, Month/Week/Agenda/Upcoming/Overdue views).
- Implemented `/profile` and `/documents` (3-tier evidence distinction, EnglishScore non-equivalence guard, private storage keys, MIME/size checks).
- Implemented `/notifications` and upgraded `/settings` (Telegram status/test, reminder intervals, AI usage & cost, Google Sheets readiness, account security & password-confirmed deletion).

### Phase 5 — V2 Backend Foundation & Documentation
- Extended `server/prisma/schema.prisma` additively with all 18 multi-user entities (`User`, `Profile`, `Education`, `Publication`, `LanguageEvidence`, `Document`, `Opportunity`, `OpportunitySource`, `AnalysisRun`, `CriterionResult`, `Application`, `Task`, `Approval`, `ApplicationStatusHistory`, `ReminderSchedule`, `NotificationLog`, `IntegrationSetting`, `AuditEvent`) and created rollback-safe SQL migration `server/prisma/migrations/20261218000000_v2_foundation/migration.sql` with RLS policies.
- Implemented `/api/v2` routes, Zod validators, transactional application/task/profile/document/settings services, SSRF URL validation, SHA-256 token digest helper, and backend Vitest suite (`server/src/v2/v2.test.ts`).
- Documented architecture and rollback procedures in `docs/BACKEND_ARCHITECTURE.md` and `docs/DATABASE_SCHEMA.md`.

## Verification Snapshot
- `npm exec -w server -- prisma validate` & `npm run prisma:generate -w server`: **PASS**
- `npm test` (`vitest run --pool=threads --no-file-parallelism`): **27 test files passed, 97 tests passed**
- `npm run build` (`server` `tsc` + `client` `tsc --noEmit && vite build`): **PASS** (zero warnings/errors; zero production DB writes)

### Phase 6 — Fix Pass (2026-12-22 / 2026-12-29)
- `b8f3222` **Security:** refresh tokens stored as SHA-256 digests (legacy sessions still work once, then rotate); optional `API_KEYS_ENCRYPTION_SECRET` with automatic re-encryption on login (R2, R3).
- `47ecbe5` **Legacy bugs:** `/add` duplicate check now actually runs (debounced); extraction prompt uses today's date per request; ntfy titles only say "TODAY" when the deadline is today; case-insensitive opportunity search; unknown statuses rejected in `updateOpportunity` / `bulkStatus`.
- `442b89d` **V2 API contracts:** `/api/v2/tasks` accepts existing opportunity IDs as parents (creates exactly one linked V2 application per opportunity, owner-checked) and returns the client task shape with audit history; `/api/v2/profile` persists education, publications, languages, references and encrypted contact details and returns the client shape; documents return client shape; settings never report untested integrations as "Connected"; the notifications toggle now persists.
- `f8f8200` **Client:** Complete / Reopen / Cancel on `/tasks` are saved to the server and shown only after commit; deleting a server-stored document deletes it on the server.
- `2dc3f50` **Applications:** saving "Closed" no longer overwrites Accepted/Rejected with Withdrawn; Submitted confirmation reference and timestamp are preserved on the record; unchanged status saves are skipped.
- `838da12` **Server lifecycle:** hardened `server/src/index.ts` with `unhandledRejection`/`uncaughtException` logging, `server.on('error')`, graceful `SIGTERM`/`SIGINT` HTTP + Prisma shutdown, and `/api/health` lifecycle test.
- `5e62688` **Input validation & R2 cleanup:** added Zod schema validation (`parseSaveExtractedPayload`) on `POST /api/extract/save` (R5) and daily `pruneExpiredRefreshTokens()` cleanup (R2).
- `d4a88e2` **AI provider privacy (R4):** required explicit `allowFallback: true` opt-in (`resolveProviderChain` + `/add` checkbox) before falling back across AI providers when a specific provider is selected.
- `533b267` **Reminder delivery tracking (R8):** `sendNotification` returns delivery status and `runDeadlineMonitor` calls `markNotified` only on confirmed ntfy delivery.

### Verification (2026-12-29)
- `npm test`: **34 test files passed, 120 tests passed**
- `npm run build`: **PASS** (server `tsc` + client `tsc --noEmit && vite build`)

### Open Items
- **R10 (Render deployment & exit-1 investigation):** `https://opportunityvault.onrender.com/api/health` timed out at 65s during inspection and Render dashboard logs (`dashboard.render.com/web/srv-d8prd9cm0tmc73b5pmpg/logs`) require user login. Confirm Render logs (`npx prisma migrate deploy`, `DIRECT_URL` env var, or runtime trace) after recent deploys.
- Live `/api/v2/analyze` worker, private object storage for document files, Telegram adapter, scheduler move off Render free tier, Google Sheets read-only importer, HttpOnly refresh cookies (R7), multi-instance atomic reminder claims (R8).
