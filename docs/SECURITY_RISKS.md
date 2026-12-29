# Opportunity Vault V2 — Security & Privacy Risks

**Date:** 2026-12-18  
**Baseline Commit:** `125365b`  
**Scope:** Defensive static review of server and client source code. No live penetration testing or credential extraction was performed.

---

## 1. Existing Security Controls to Preserve

- **HTTP Hardening (`server/src/index.ts`):** `helmet()`, CORS restricted to `env.clientUrl` with `credentials: true`, `cookie-parser`, `express.json({ limit: '2mb' })`, and tiered `express-rate-limit` (`apiLimiter`, `authLimiter`, `extractionLimiter`).
- **Production Secret Guard (`server/src/config/env.ts`):** Throws on startup in `production` if `JWT_ACCESS_SECRET` or `JWT_REFRESH_SECRET` uses dev fallbacks or is under 32 characters.
- **Password & Key Encryption (`server/src/services/auth.service.ts`, `secretCrypto.ts`):** Passwords hashed with `bcryptjs` (12 rounds); BYOK API keys encrypted with AES-256-GCM (`enc:v1:...`), and `serializeUser` returns only `apiKeyConfigured` booleans rather than plaintext keys.
- **SSRF Guard on Notification URL (`server/src/utils/notificationUrl.ts`):** Restricts `ntfyServerUrl` to `https://ntfy.sh` with no custom port.
- **Per-User Scoping:** Opportunity endpoints enforce `userId: req.user!.userId` ownership checks.

---

## 2. Prioritized Risk Register

| ID | Severity | Status / Location | Risk Description | Required Control |
|---|---|---|---|---|
| **R1** | **Critical** | Historical Git (`< 209466a`) `.env.example` | Prior to commit `209466a`, real Supabase `DATABASE_URL` and `DIRECT_URL` credentials were committed in `.env.example`. Although `.env.example` is now sanitized at `125365b`, git history still contains the old string. | Confirm Supabase database password has been rotated; scrub git history if repository remains public. |
| **R2** | **High** · **Fixed (`b8f3222`, `5e62688`)** | `server/src/services/auth.service.ts` (`createRefreshToken`, `refreshAccessToken`, `pruneExpiredRefreshTokens`), `server/src/jobs/deadlineMonitor.ts` | Refresh tokens were stored as raw plaintext strings and expired rows accumulated. | New tokens are stored as SHA-256 digests (`utils/tokenDigest.ts`); legacy rows validate once and rotate. `pruneExpiredRefreshTokens()` now cleans up expired rows on the daily cron schedule. |
| **R3** | **High** · **Fixed (`b8f3222`)** | `server/src/services/auth.service.ts`, `utils/apiKeyVault.ts` | Key derivation for stored user API keys used `JWT_REFRESH_SECRET`, so rotating it would lose stored keys. | Optional `API_KEYS_ENCRYPTION_SECRET` is now the primary key; reads fall back to `JWT_REFRESH_SECRET` and records are re-encrypted on next login. Behaviour is unchanged until the new variable is set. |
| **R4** | **High** · **Fixed (`d4a88e2`)** | `server/src/services/extraction.service.ts` (`extractWithFallback`, `resolveProviderChain`), `client/src/pages/Add.tsx` | Automatic fallback chains previously forwarded pasted text/images to other external AI providers without consent when the chosen provider failed. | Selecting a provider now runs only that provider unless `allowFallback: true` is explicitly opted in on `/add` and `POST /api/extract`. Automatic mode (no preferred provider) retains fallback. |
| **R5** | **High** · **Fixed (`47ecbe5`, `5e62688`)** | `server/src/controllers/opportunity.controller.ts` (`saveExtracted`, `updateOpportunity`, `bulkStatus`), `server/src/utils/extractSaveValidator.ts` | `saveExtracted`, `updateOpportunity`, and `bulkStatus` lacked full input/enum validation. | `saveExtracted` now validates `extracted`, `rawText`, URLs, and `AppStatus` via Zod (`parseSaveExtractedPayload`) and strips unknown keys (`userId`, `id`). `updateOpportunity` and `bulkStatus` reject unknown statuses and malformed IDs. |
| **R6** | **High** | Future V2 URL Fetcher & Document Uploader | Fetching arbitrary opportunity URLs introduces SSRF/redirect risks; uploading PDFs/CVs introduces file-parsing, XSS/prompt-injection, and oversized-payload risks. | Block private/loopback IP ranges (`127.0.0.0/8`, `10.0.0.0/8`, `169.254.169.254`, etc.), disallow unverified redirects, stream-bound uploads, isolate private documents, and treat extracted text strictly as untrusted data. |
| **R7** | **High** | `client/src/store/authStore.ts` | `accessToken` and `refreshToken` are persisted in `localStorage` (`ov-auth`), making them readable by any XSS payload. | Move refresh tokens to `HttpOnly; Secure; SameSite=Lax` cookies in a future auth hardening pass and enforce strict CSP. |
| **R8** | **Medium** · **Partly fixed (`533b267`)** | `server/src/jobs/deadlineMonitor.ts`, `deadline.service.ts`, `notification.service.ts` | `sendNotification` swallowed delivery errors and `markNotified` ran unconditionally even when ntfy failed. | `sendNotification` now returns delivery status (`boolean`), and `runDeadlineMonitor` only records `markNotified` after confirmed delivery. Remaining: atomic `ReminderSchedule` DB claim across multiple instances. |
| **R9** | **Low** · **Fixed upstream (`209466a`)** | `server/src/middleware/errorHandler.ts` | Unhandled 500 errors returned `err.message`. | Now returns a generic message plus an `errorId`, with full details logged server-side only. |
| **R10** | **High** · **Open — deployment** | `render.yaml` (`startCommand: npx prisma migrate deploy && npm start`) | Every API start on Render applies pending Prisma migrations automatically. Pushing `20261218000000_v2_foundation` to `main` means the next Render deploy (auto-deploy on push, if enabled) applies it to the production database. The migration is additive (new tables, nullable columns, RLS on new tables only), but it was not rehearsed on staging first. | Check the Render dashboard for a deploy after `4d69055`. If auto-deploy is on, either confirm the migration result on production or pause auto-deploy and rehearse on staging before the next deploy. |
