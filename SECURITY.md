# Nexivra — Security Controls & Posture

## 1. Security Fixes Implemented (Phase 1 & 2)
| Severity | Previous Vulnerability | Resolution |
|---|---|---|
| **P0** | Hardcoded mock Clerk server user (`mock_user_123`) allowed unauthenticated write access everywhere | Removed `lib/mock-clerk-server.ts` and `lib/mock-clerk-client.tsx`; integrated real `@clerk/nextjs` with fail-closed `requireAuth()` |
| **P0** | IDOR on `/api/posts/[postId]/like` and `/dislike` (accepted arbitrary `userId` from JSON body) | Server ignores client body and derives actor exclusively from verified Clerk session |
| **P0** | Unauthenticated, un-rate-limited `/api/gemini/*` endpoints (cost abuse / DoS) | Enforced `requireAuth()`, Zod validation, and `20 req/hour/user` rate limit |
| **P0** | Next.js `14.2.3` middleware/framework advisories | Upgraded to `next@14.2.35` and `eslint-config-next@14.2.35` |
| **P1** | Unvalidated base64 image uploads (MIME spoofing, SVG XSS, unbounded size) | Added `validateImageDataUrl()` enforcing allowed raster formats (JPEG/PNG/WebP/GIF), 5 MB decoded limit, and magic-byte verification |
| **P1** | Prompt injection surface on Gemini endpoints | Wrapped user inputs inside `<user_input>` XML delimiters, escaped breakout tags, added explicit untrusted-data rules |
| **P1** | Missing HTTP security headers | Configured `X-Content-Type-Options`, `X-Frame-Options: DENY`, `Referrer-Policy`, `Permissions-Policy`, `HSTS`, `X-DNS-Prefetch-Control`, and `poweredByHeader: false` |
| **P1** | Error leakage & inconsistent error responses | Centralized `AppError` + `handleApiError()` returns safe codes and `x-request-id`; stack traces never sent to clients |
| **P1** | Missing audit logs for mutating operations | Added `recordAuditLog()` writing structured events and persisting to `audit_logs` table |
| **P1** | Secrets risk in logs | `logger.ts` recursively redacts keys matching `password`, `secret`, `token`, `apiKey`, `authorization`, `cookie`, `databaseUrl` |

## 2. Authentication & Authorization
- **Server-side verification:** Every mutating API route and Server Action calls `requireAuth()` (`lib/auth/session.ts`).
- **RBAC:** Roles supported: `member`, `mentor`, `recruiter`, `org_admin`, `moderator`, `admin`. Helper `assertRole()` enforces role requirements; `assertOwnerOrAdmin()` enforces ownership or moderator/admin privilege on destructive actions (e.g., post deletion).
- **Middleware:** `middleware.ts` applies `clerkMiddleware()` when Clerk keys are configured and attaches `x-request-id` for request tracing.

## 3. Input Validation & Data Protection
- All API routes and Server Actions validate input with **Zod** (`lib/validation/schemas.ts`), including strict regex validation on resource IDs (`^[a-zA-Z0-9_-]+$`).
- All PostgreSQL queries use parameterized tagged templates via `@neondatabase/serverless` (no string interpolation into SQL).
- Gemini Interactions API calls pass `store: false` so user prompts and startup pitches are not retained server-side for multi-turn storage.

## 4. Rate Limiting
- Implemented sliding-window limiter (`lib/security/rate-limit.ts`) with bounded key capacity (`10,000` keys):
  - AI endpoints: `20` requests / hour / user
  - Write endpoints: `60` requests / 15 min / user
  - Read endpoints: `120` requests / min / IP
- **Known limitation:** The current limiter is in-memory per runtime instance. Before high-traffic horizontal scaling on Vercel, swap the backend with Upstash Redis (`UPSTASH_REDIS_REST_URL` / `UPSTASH_REDIS_REST_TOKEN`).

## 5. Remaining Security & Compliance Roadmap
- Content-Security-Policy (CSP) header tailored to Clerk and Cloudinary origins (after live staging verification).
- Distributed rate limiting (Redis/KV) and bot protection (e.g., Cloudflare Turnstile) for public signup/forms.
- GDPR data export (`GET /api/account/export`), account deletion (`DELETE /api/account`), and explicit consent tracking tables (Phase 3–4).
- Verified payment webhook signatures (e.g., Stripe HMAC verification) when paid mentorship/subscriptions are enabled (Phase 6).
- Automated dependency vulnerability scanning (`npm audit --production`, Dependabot/Renovate, SAST) in CI.
