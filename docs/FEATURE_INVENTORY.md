# Opportunity Vault V2 — Feature Inventory

**Date:** 2026-12-18  
**Baseline Commit:** `125365b`  
**Legend:** **Present** = implemented in source; **Partial** = partially implemented or missing V2 controls; **Planned** = not yet implemented.

---

## 1. Existing Working Features (Preserve)

- **Authentication & Session Renewal:** Registration (`Min. 12 characters`), login, rotating refresh tokens (`POST /api/auth/refresh`), logout, profile name update (`PATCH /api/auth/me`), password change (`POST /api/auth/change-password`), and account deletion endpoint (`DELETE /api/auth/me`).
- **AI Text & Image Extraction (`/add`):** Paste raw text or drag-and-drop/browse an image; select across 12 AI providers (`groq`, `zhipu`, `gemini`, `mistral`, `aion`, `openrouter`, `llm7`, `kilo`, `huggingface`, `cloudflare`, `cohere`, `ollama`); multi-opportunity preview; editable fields; confidence warnings.
- **Manual Entry (`/add/manual`):** Full structured form saving directly via `POST /api/extract/save`.
- **Opportunities List & Detail (`/opportunities`, `/opportunities/:id`):** Filtering (`type`, `status`, `country`, `urgency`, `search`), server-assisted sorting (`deadline`, `createdAt`, `updatedAt`, `name`, `status`, `type`, `countries`, `daysLeft`), column visibility toggle, URL-persisted filter params, responsive table/card switch, bulk status update (`POST /api/opportunities/bulk-status`), bulk delete, single edit/delete, and status timeline.
- **Settings (`/settings`):** Account profile/password, BYOK encrypted AI keys + per-provider test button, `ntfy.sh` preferences + test notification, CSV / JSON / Notion database export.

---

## 2. Eight Primary V2 Screens — Gap Analysis

| Screen | Route(s) | Current Status | V2 Target Acceptance Requirements |
|---|---|---|---|
| **Dashboard** | `/dashboard` | **Partial** (`Dashboard.tsx`, `GET /api/stats/overview`) | 5 summary cards linking to filtered views; Quick AI Analyzer launch; My Applications table; Upcoming Deadlines (with timezone, excluding expired); Preparation Tasks; Eligibility Review Queue; Recent Activity. |
| **AI Analyzer** | `/analyze` (plus `/add`, `/add/manual`) | **Partial** (`/add` handles text/image extraction only) | Accept URL, PDF, image, or text; OpenAI/Gemini/Automatic provider selector; Standard/Detailed depth; real 6-stage progress; 5 verdicts (`Eligible`, `Conditionally Eligible`, `Not Eligible`, `Expired`, `Unverified`); research fit; criterion-by-criterion evidence comparison; verdict-specific save/review gates. |
| **Applications / Opportunities** | `/opportunities`, `/applications` | **Present** (`/opportunities`) | Filter by institution, country, intake, stage, fit, and deadline; preserve URL filters on return from detail; exclude unverified/expired drafts from active totals. |
| **Application Details** | `/opportunities/:id` | **Partial** | Add criteria evidence table, funding/fees breakdown, linked documents, preparation tasks with dependencies, and audit history alongside existing edit/status controls. |
| **My Tasks** | `/tasks` | **Planned** (requirements stored only as JSON string array) | Parent application, task title, official vs. internal due date, status (`Not Started`, `In Progress`, `Waiting`, `Completed`, `Cancelled`), next action, and per-task alert suppression on completion. |
| **Calendar & Deadlines** | `/calendar` | **Partial** (`/api/opportunities/urgent`, `/upcoming`) | Agenda and calendar views; distinguish Official deadlines from Internal targets; show source timezone + local timezone (`Asia/Jakarta` default); click-through to application/task. |
| **Academic Profile & Documents** | `/profile`, `/documents` | **Planned** | CV upload & structured extraction (education, GPA, languages, publications, experience, nationality, residence); explicit user confirmation before reuse; private document storage without public URLs. |
| **Notifications & Settings** | `/notifications`, `/settings` | **Partial** (`/settings` has ntfy + AI + export) | Local timezone selector, Telegram bot integration (disabled by default) + dry-run preview, redacted delivery log, and provider permissions. |

---

## 3. Defects & Inconsistencies Identified in Baseline (`125365b`)

1. **Duplicate check dead condition in `client/src/pages/Add.tsx` (lines 67–70):** Compares `extractions.length !== prevExtrLen` where `prevExtrLen = extractions.length` in the same render, so duplicate checking never runs automatically after extraction.
2. **Broken Account Deletion UI in `client/src/components/settings/AccountSettings.tsx` (lines 88–91):** Sends `DELETE /api/auth/me` with no `{ password }` body, while `server/src/controllers/auth.controller.ts` requires password confirmation (`400 Password confirmation is required`).
3. **Dark-theme leftovers on light cards:** `ApplicationFunnel.tsx`, `TypeBreakdown.tsx`, `RecentlyAdded.tsx`, `ActivityFeed.tsx`, `ExportSettings.tsx`, and `NotificationSettings.tsx` still contain `text-white`, `bg-base`, and `border-white/10` classes that reduce readability on white surfaces.
4. **Non-functional TopBar controls & stale Sidebar counts:** Bell button and profile chip in `TopBar.tsx` have no actions; `Sidebar.tsx` derives quick-filter counts from the paginated/filtered `opportunityStore.opportunities` slice instead of `/api/stats/overview`.
5. **Stale module-level date in `server/src/services/ai/prompt.ts`:** `NOW` is evaluated once at server startup rather than per request inside `buildPrompt()`.
6. **Outdated AI model IDs in extractors:** `geminiExtractor.ts` (`gemini-1.5-flash`) and `groqExtractor.ts` (`llama-3.2-90b-vision-preview`) reference models that may be deprecated by upstream providers.
7. **Broken `ntfy` urgent title logic:** `deadlineMonitor.ts` sets `"Apply TODAY"` when `daysLeft <= 2` instead of only when `daysLeft === 0`.
8. **Case-sensitive search:** `opportunity.controller.ts` uses `{ contains: search }` without `mode: 'insensitive'`.

---

## 4. Five V2 Eligibility Verdicts

| Verdict | UI & Persistence Rule |
|---|---|
| **Eligible** | Official call verified open and mandatory criteria evidenced -> show save confirmation and task preview; server rechecks before transactional save. |
| **Conditionally Eligible** | Missing or pending evidence identified -> route to Eligibility Review Queue; require explicit user approval before active tracking. |
| **Not Eligible** | Show concise, exact disqualifying reason (`1–3` sentences) -> stop; no active-application save action or tasks. |
| **Expired** | Show closing date and historical status -> exclude from active list; no active save action. |
| **Unverified** | Explain which official source/evidence is missing -> no active save; prompt user for official URL/source. |
