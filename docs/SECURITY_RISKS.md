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
| **R2** | **High** | `server/src/services/auth.service.ts` (`createRefreshToken`, `refreshAccessToken`) | Refresh tokens are stored and queried as raw plaintext strings in `RefreshToken.token`. A DB read exposure compromises active sessions. | Store `SHA-256(refreshToken)` digests in DB; prune expired tokens on schedule; add tests for replay rejection. |
| **R3** | **High** | `server/src/services/auth.service.ts` (`serializeUser`, `updateUserSettings`) | AES-256-GCM key derivation uses `env.jwtRefreshSecret`. Rotating the JWT refresh secret will break decryption of stored user API keys. | Introduce a dedicated, versioned `API_KEYS_ENCRYPTION_SECRET` with key-version prefix (`enc:v2:...`) and graceful fallback rotation. |
| **R4** | **High** | `server/src/services/extraction.service.ts` (`extractWithFallback`) | Automatic fallback chains can forward pasted text or images to external AI providers other than the user's selected provider, risking unintended exposure of sensitive CVs/profile data. | Require explicit opt-in for fallback; enforce a user provider allowlist; block automatic fallback when private profile/CV documents are attached. |
| **R5** | **High** | `server/src/controllers/opportunity.controller.ts` (`saveExtracted`, `updateOpportunity`, `bulkStatus`) | `saveExtracted` trusts client-supplied `extracted` and `userEdits` without Zod schema validation, and `updateOpportunity`/`bulkStatus` do not validate enum values against `AppStatus`. | Validate all write payloads with Zod; enforce server-derived eligibility verdicts before marking an opportunity as verified/active. |
| **R6** | **High** | Future V2 URL Fetcher & Document Uploader | Fetching arbitrary opportunity URLs introduces SSRF/redirect risks; uploading PDFs/CVs introduces file-parsing, XSS/prompt-injection, and oversized-payload risks. | Block private/loopback IP ranges (`127.0.0.0/8`, `10.0.0.0/8`, `169.254.169.254`, etc.), disallow unverified redirects, stream-bound uploads, isolate private documents, and treat extracted text strictly as untrusted data. |
| **R7** | **High** | `client/src/store/authStore.ts` | `accessToken` and `refreshToken` are persisted in `localStorage` (`ov-auth`), making them readable by any XSS payload. | Move refresh tokens to `HttpOnly; Secure; SameSite=Lax` cookies in a future auth hardening pass and enforce strict CSP. |
| **R8** | **Medium** | `server/src/jobs/deadlineMonitor.ts`, `deadline.service.ts` | `sendNotification` runs before `markNotified`, and multiple instances or restarts can trigger duplicate notifications. | Persist `ReminderEvent` rows and claim them atomically before outbound delivery; record provider receipts. |
| **R9** | **Low** | `server/src/middleware/errorHandler.ts` | Unhandled 500 errors return `err.message`, which can expose Prisma/driver internals to clients. | Return generic `"Internal server error"` in production while logging full structured errors server-side. |
