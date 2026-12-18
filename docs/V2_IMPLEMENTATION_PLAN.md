# Opportunity Vault V2 — Implementation Plan

**Date:** 2026-12-18  
**Baseline Commit:** `125365b`  
**Strategy:** Incremental, non-breaking upgrade on the existing React/Vite + Express/Prisma monorepo. Preserve all V1 routes, authentication, existing opportunity records, and exports.

---

## Phase 0 — Baseline Audit & Documentation (Current)
- Sync local checkout with `origin/main` (`125365b`), install lockfile dependencies, generate Prisma client, and verify baseline Vitest (`11` files / `58` tests) + `npm run build` (`server` + `client`).
- Deliver reconciled `docs/ARCHITECTURE_AUDIT.md`, `docs/FEATURE_INVENTORY.md`, `docs/DATABASE_AUDIT.md`, `docs/SECURITY_RISKS.md`, `docs/V2_IMPLEMENTATION_PLAN.md`, and `docs/PROGRESS.md`.

## Phase 1 — Shared Design System & Responsive Application Shell
- Create `docs/DESIGN_SYSTEM.md` specifying the minimalist SaaS palette (Navy `#102A43`, Primary Blue `#1769E0`, Teal `#0D9488`, White `#FFFFFF`, Light Neutral `#F8FAFC`, Main Text `#172033`, Secondary Text `#64748B`, Dividers `#E2E8F0`), typography scale, spacing tokens, and accessible state patterns.
- Update `client/tailwind.config.js` and `client/src/index.css` with light-first tokens structured for future dark-mode theming.
- Upgrade shared UI primitives (`Button`, `Input`, `Textarea`, `Select`, `FileUpload`, `Table`, `Pagination`, `ConfirmDialog`, `Modal`, `StateFeedback`).
- Implement responsive `AppShell`, collapsible desktop `Sidebar`, mobile navigation drawer/bottom bar, accessible `TopBar` with account menu, and scaffolded navigation for all 10 V2 destinations (`Dashboard`, `AI Analyzer`, `Opportunities`, `My Applications`, `Tasks`, `Calendar`, `Academic Profile`, `Documents`, `Notifications`, `Settings`) while preserving all V1 routes (`/add`, `/add/manual`, `/opportunities/:id`, `/login`, `/register`, `/`).
- Add route-based lazy loading to reduce the initial client JS bundle (`907.51 kB`).

## Phase 2 — Opportunity Vault V2 Dashboard
- Rebuild `/dashboard` (`client/src/pages/Dashboard.tsx` + `client/src/components/dashboard/*`) with all 8 V2 sections:
  1. Page header (title, authenticated greeting, last refresh timestamp, refresh control)
  2. Summary metrics (Active applications, Upcoming deadlines, Pending tasks, Submitted applications, Pending eligibility reviews)
  3. Quick AI Analyzer (URL input, Analyze action, PDF upload handoff, link to `/analyze`)
  4. My Applications table (with dynamic days remaining and plain-text statuses)
  5. Upcoming Deadlines (excluding expired opportunities, showing official source timezone)
  6. Preparation Tasks (with explicit `DEMO` isolation where backend tasks do not yet exist)
  7. Eligibility Review Queue (conditional records awaiting review/approval)
  8. Recent Activity feed
- Add pure metric/selector helpers (`dashboardMetrics.ts`) and Vitest unit/UI tests covering rendering, empty/error states, dynamic day calculations, and link targets.

## Phase 3 — Opportunity Vault V2 AI Analyzer UI (`/analyze`)
- Define typed V2 analyzer contracts (`client/src/types/analyzer.types.ts`) and service interface (`client/src/services/analyzerService.ts`) compatible with the future backend pipeline—without simulating real verification or writing records during mock/demo previews.
- Build `/analyze` UI with:
  - Multi-input panel (URL, PDF/image upload, pasted text, provider selector: `OpenAI` / `Gemini` / `Automatic`, depth selector: `Standard` / `Detailed`, validation, Cancel, Retry)
  - Backend-confirmed 6-stage progress tracker (`Source retrieval` -> `Official-source verification` -> `Requirements extraction` -> `Profile matching` -> `Eligibility evaluation` -> `Structured report preparation`)
  - Structured report sections A–I (Eligibility verdict, Research fit, Opportunity info, Criterion-by-criterion comparison table, Funding & fees, Missing requirements, Prioritized actions, Official sources & verification time, Run metadata)
  - Distinct verdict gates for `Eligible`, `Conditionally Eligible`, `Not Eligible`, `Expired`, and `Unverified`
  - Explicitly labeled `DEMO` preview mode so reviewers can inspect all verdict states safely without fabricating verification.
- Add UI and interaction tests (`Analyze.test.tsx`, `analyzerService.test.ts`).

## Phases 4–8 (Subsequent Backend & Migration Roadmap — Out of Current UI Scope)
- **Phase 4:** Additive Prisma migrations (`AcademicProfile`, `Document`, `Assessment`, `SourceEvidence`, `ApprovalEvent`, `RequirementTask`, `ReminderEvent`, `ImportMapping`) + R1–R9 security hardening.
- **Phase 5:** Server-side official source verification, OpenAI + Gemini structured evaluation endpoints, transactional save + automatic task generation.
- **Phase 6:** Notifications scheduler (`Asia/Jakarta` timezone, `10/5/3` task offsets, `3/0` application offsets, disabled-by-default Telegram bot adapter, dry-run previews).
- **Phase 7:** Read-only Google Sheet migration dry-run & idempotent reconciliation.
- **Phase 8:** End-to-end staging verification, PWA offline polish, and production cutover checklist.
