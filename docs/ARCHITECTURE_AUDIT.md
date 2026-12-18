# Opportunity Vault V2 — Architecture Audit

**Date:** 2026-12-18  
**Baseline Commit:** `125365b` (`main`, synced with `origin/main` at `https://github.com/duleab/OpportunityVault`)  
**Target Live URL:** `https://opportunity-vault-client.vercel.app/dashboard`  
**Decision:** **Retain and extend the existing React 18 / Vite + Express / Prisma / PostgreSQL monorepo.** A framework rewrite (e.g., Next.js) is unnecessary and would jeopardize working auth, extraction adapters, and existing user records.

---

## 1. Current Technology Stack & Build System

| Layer | Technology | Notes from Checkout (`125365b`) |
|---|---|---|
| **Monorepo / Package Manager** | npm workspaces (`client`, `server`) | Root `package.json` runs `concurrently` for `dev`; `build` runs `server` (`tsc`) then `client` (`tsc --noEmit && vite build`). |
| **Frontend** | React `18.3.1`, TypeScript `5.8.2`, Vite `6.2.2` | `react-router-dom` `6.30.0`, `zustand` `5.0.3`, `@tanstack/react-table` `8.21.2`, `recharts` `2.15.1`, `lucide-react` `0.479.0`, `react-hot-toast` `2.5.2`, `tailwindcss` `3.4.17`. |
| **Backend** | Node.js `v22.16.0`, Express `4.21.2`, TypeScript `5.8.2` | ESM (`"type": "module"`), `helmet` `8.3.0`, `express-rate-limit` `8.7.0`, `cors`, `cookie-parser`, `bcryptjs`, `jsonwebtoken`, `axios`, `node-cron` `4.6.0`, `zod` `3.24.2`. |
| **Database / ORM** | PostgreSQL + Prisma `6.4.1` | `server/prisma/schema.prisma` (`User`, `Opportunity`, `RefreshToken`). |
| **Testing** | Vitest `4.1.11` | 11 test files / 58 passing unit tests (utilities, config, AI provider adapters). Zero React UI or integration tests yet. |
| **Deployment** | Vercel (client SPA) + Render (API) + Supabase (PostgreSQL) | `client/vercel.json` rewrites non-asset paths to `/index.html`; `render.yaml` deploys `server` on Render `free` plan with `npx prisma migrate deploy && npm start`. |

---

## 2. Routing, Pages & Component Architecture

### Existing Client Routes (`client/src/App.tsx`)
- Public: `/` (`Landing`), `/login` (`Login`), `/register` (`Register`)
- Protected via `AppShell`: `/dashboard` (`Dashboard`), `/opportunities` (`Opportunities`), `/opportunities/:id` (`Detail`), `/add` (`Add`), `/add/manual` (`AddManual`), `/settings` (`Settings`)
- Catch-all `*` redirects to `/`.

### Reusable UI & Feature Components (`client/src/components/`)
- **Layout:** `AppShell`, `Sidebar`, `TopBar`, `ErrorBoundary`
- **UI Primitives:** `Button`, `Badge`, `Select`, `Modal`, `ConfirmDialog`, `Pagination`, `CountdownTimer`, `DateDisplay`, `DuplicateWarning`, `Sparkline`
- **Dashboard:** `StatsRow`, `DeadlineTimeline`, `TypeBreakdown`, `ApplicationFunnel`, `RecentlyAdded`, `ActivityFeed` (note: `ActivityFeed` exists but is unused; `ApplicationFunnel`, `TypeBreakdown`, `RecentlyAdded`, and `ActivityFeed` still contain dark-mode `text-white` classes on white cards)
- **Table / Cards:** `OpportunityTable`, `OpportunityCard`, `StatusBadge`, `UrgentBanner`, `TableFilters`, `TableSearch`, `SortControls`, `ColumnToggle`, `FilterChips`
- **Intake & Detail:** `PasteInput`, `ExtractionLoading`, `ExtractionPreview`, `OpportunityDetail`, `EditForm`, `StatusTimeline`, `StatusUpdater`
- **Settings:** `AccountSettings`, `AIProviderSettings`, `NotificationSettings`, `ExportSettings`

---

## 3. Request Path & Scheduled Jobs

1. **Authentication:** JWT access tokens (`15m`) + rotating DB-backed refresh tokens (`7d`) stored in `localStorage` (`ov-auth`). `AppShell` triggers silent refresh on mount.
2. **Intake (`/add`):** `useExtraction` calls `POST /api/extract` -> `extractWithFallback` across 12 registered AI adapters (`groq`, `zhipu`, `gemini`, `mistral`, `aion`, `ollama`, `openrouter`, `llm7`, `kilo`, `huggingface`, `cloudflare`, `cohere`). User reviews editable `ExtractionPreview` cards, checks `GET /api/opportunities/check-duplicate`, and calls `POST /api/extract/save`.
3. **Persistence:** `opportunity.controller.ts` merges extracted JSON + edits, calculates urgency, creates `Opportunity`, and triggers non-fatal `notifyNewOpportunity`.
4. **Scheduling:** `server/src/index.ts` invokes `startDeadlineMonitor()` (`0 9 * * *` daily check, `0 9 * * 0` weekly summary, no explicit timezone). On Render's `free` tier, idle spin-down prevents reliable cron execution.

---

## 4. Existing External Workflow

An existing personal workflow uses a **Google Sheets master**, **AppSheet views**, and an **Apps Script Telegram bot**, separate from the repository's `ntfy.sh` integration. During V2 staging, the Sheet remains authoritative until validated read-only import rehearsal and explicit owner cutover.

---

## 5. Architecture Changes Required for V2

### Preserve
- React/Vite + Express/Prisma workspace split and existing routes (`/dashboard`, `/opportunities`, `/opportunities/:id`, `/add`, `/add/manual`, `/settings`, `/login`, `/register`).
- Existing AI provider adapters, encrypted BYOK key storage, CSV/JSON/Notion export, and `ntfy.sh` notification support.

### Modify
- **Shared Design System & Shell:** Unify all components onto a clean light minimalist SaaS palette (Navy `#102A43`, Primary Blue `#1769E0`, Teal `#0D9488`, White `#FFFFFF`, Light Neutral `#F8FAFC`), remove dark-theme leftovers, add accessible navigation for all 10 V2 destinations, and add route-level code splitting to reduce the `907.51 kB` JS bundle.
- **Intake & AI Analyzer (`/analyze` + `/add`):** Separate AI text extraction from server-owned official-source verification, evidence matching against `AcademicProfile`, and the 5-state eligibility verdict gate before active persistence.
- **Dashboard & Trackers:** Align metrics to real active applications, pending reviews, tasks, and verified deadlines with timezone awareness (`Asia/Jakarta` default + official source zone).

### Add (Later Backend & Schema Phases)
- `AcademicProfile`, `Document`, `Assessment`, `SourceEvidence`, `ApprovalEvent`, `RequirementTask`, `ReminderEvent`, and `ImportMapping` models (additive Prisma migrations).
- Bounded file upload path for PDFs/CVs instead of raising the global `2 MB` JSON limit.
- Server-enforced eligibility decisions, transactional task generation, idempotent reminder claims, and Telegram adapter (disabled by default).

---

## 6. Files Likely to Be Changed Across V2

- **Design System & Layout (Phase 1):** `client/tailwind.config.js`, `client/src/index.css`, `client/src/App.tsx`, `client/src/components/layout/{AppShell,Sidebar,TopBar}.tsx`, `client/src/components/ui/*`, new V2 placeholder/scaffold pages (`Applications`, `Tasks`, `Calendar`, `Profile`, `Documents`, `Notifications`).
- **Dashboard V2 (Phase 2):** `client/src/pages/Dashboard.tsx`, `client/src/components/dashboard/*`, `client/src/utils/dashboardMetrics.ts`.
- **AI Analyzer UI (Phase 3):** `client/src/pages/Analyze.tsx`, `client/src/types/analyzer.types.ts`, `client/src/services/analyzerService.ts`, `client/src/components/analyzer/*`.
- **Backend / Database (Phases 2–7 of V2 Plan):** `server/prisma/schema.prisma`, `server/src/services/*`, `server/src/controllers/*`, `server/src/jobs/*`.
