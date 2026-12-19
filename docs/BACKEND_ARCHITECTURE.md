# Opportunity Vault V2 — Backend Architecture

**Date:** 2026-12-18  
**Runtime:** Node.js `v22.16.0`, Express `4.21.2` (ESM TypeScript), Prisma `6.4.1`, PostgreSQL

---

## 1. Retained vs. Extended Infrastructure

Opportunity Vault already provides a working Express + Prisma + PostgreSQL backend with JWT authentication (`authMiddleware`), `bcryptjs` hashing, `helmet` security headers, tiered `express-rate-limit` middleware, AES-256-GCM BYOK key encryption, and 12 AI extraction adapters. Rather than replacing Prisma or introducing a second database/auth provider, V2 **extends the existing backend additively** under `/api/v2`.

---

## 2. API Surface (`/api/v2`, All Authenticated)

Mounted in `server/src/index.ts` -> `server/src/v2/routes/v2.routes.ts`:

| Endpoint | Purpose & Controls |
|---|---|
| `GET /api/v2/applications` | List account-owned applications with linked tasks, approvals, and status history. |
| `GET /api/v2/applications/:id` | Per-user scoped detail lookup (`404` for missing or cross-user records). |
| `POST /api/v2/applications` | Zod-validated creation inside `prisma.$transaction`, deduplicated by `(userId, officialCallKey, intake)`, writing initial `ApplicationStatusHistory` and `AuditEvent`. |
| `PATCH /api/v2/applications/:id/status` | Enforces `submissionRef` and `submittedAt` evidence before allowing transition to `Submitted`; appends immutable status history and audit log. |
| `GET /api/v2/tasks`, `POST /api/v2/tasks`, `PATCH /api/v2/tasks/:id` | Enforces valid same-owner parent `applicationId`, blocks past `Internal` deadlines on creation, suppresses `ReminderSchedule` rows on `Completed`/`Cancelled` without changing parent application status, and re-enables reminders on reopen. |
| `GET /api/v2/profile`, `PUT /api/v2/profile` | Account-owned academic profile with version increment and EnglishScore non-equivalence enforcement. |
| `GET /api/v2/documents`, `POST /api/v2/documents`, `DELETE /api/v2/documents/:id` | Private document metadata registry with strict MIME/size validation (`15 MB` max), `private/<userId>/...` storage keys, and zero public permanent URLs. |
| `GET /api/v2/settings`, `PUT /api/v2/settings/reminders` | Integration state (`Not configured` / `Pending setup` when unprovisioned), AI usage summary, redacted notification logs, and `Asia/Jakarta` reminder preferences. |
| `POST /api/v2/notifications/telegram/test` | Disabled-by-default `501` until server-side Telegram bot credentials are provisioned. |
| `POST /api/v2/analyze` | Zod + SSRF-checked analyzer contract returning `501` until live official-source verification workers are enabled (never simulates verification). |

---

## 3. Security & Transaction Guarantees

- **Server-Side Ownership:** Every V2 query scopes by `req.user!.userId`, and PostgreSQL Row-Level Security (`RLS`) policies are included in the V2 migration for session-variable enforcement (`app.current_user_id`).
- **SSRF Protection (`security.service.ts`):** `assertSafeExternalUrl` rejects non-HTTP(S) schemes, `localhost`, `.local`, metadata endpoints (`169.254.169.254`), and RFC1918/link-local IP ranges.
- **Refresh Token Digest Utility (`hashTokenDigest`):** Provides SHA-256 hashing so refresh token rotation can store digests instead of raw tokens.
- **Required Environment Variable Names (No Secrets Printed):**
  - `DATABASE_URL`
  - `DIRECT_URL`
  - `JWT_ACCESS_SECRET`
  - `JWT_REFRESH_SECRET`
  - `API_KEYS_ENCRYPTION_SECRET` (recommended dedicated V2 key)
  - `CLIENT_URL`
  - `PORT`
  - `NODE_ENV`
  - `AI_PROVIDER`
  - `GEMINI_API_KEY` / `OPENAI_API_KEY` / optional provider keys
  - `NTFY_DEFAULT_SERVER`
  - `TELEGRAM_BOT_TOKEN` (optional, server-only, disabled by default)
