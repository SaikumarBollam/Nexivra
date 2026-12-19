# Nexivra — Testing Strategy & Guide

## 1. Commands
| Command | Purpose |
|---|---|
| `npm run typecheck` | Strict TypeScript compiler check (`tsc --noEmit`) |
| `npm run lint` | ESLint / Next.js lint check |
| `npm test` | Run all Vitest unit & integration tests once |
| `npm run test:watch` | Interactive Vitest watch mode |
| `npm run test:coverage` | Vitest run with V8 coverage reporting |
| `npm run build` | Production Next.js build (`output: 'standalone'`) |

## 2. Current Test Suite (`tests/`)
- `tests/unit/schemas.test.ts` — Zod validation bounds, trimming, safe ID regex, pagination cursor checks, AI prompt & pitch validation.
- `tests/unit/media.test.ts` — Magic-byte checks for PNG, JPEG, GIF89a, WebP; rejects SVG, spoofed MIME headers, and files > 5 MB.
- `tests/unit/rate-limit.test.ts` — Sliding-window throttling, independent keys, window reset, bounded LRU-like key eviction.
- `tests/unit/errors-logger.test.ts` — Secret redaction, `AppError` status code / header mapping, zero stack-trace or secret leakage on 500s.
- `tests/unit/ai-prompts.test.ts` — Prompt versioning, XML delimiter breakout escaping, anti-hallucination system instruction invariants.
- `tests/integration/api-routes.test.ts` — Direct handler execution verifying `/api/health` degraded readiness, `401` fail-closed auth on likes/dislikes/comments/AI, IDOR immunity, `400` bad IDs, and `503` unconfigured DB errors.
- `tests/unit/phase3-schemas.test.ts` — Profile completeness scoring, profile/job/mentor/booking/event/message Zod schemas, and `javascript:` URL rejection.
- `tests/integration/phase3-api.test.ts` — Fail-closed `401` and `503` verification across all Phase 3 API routes (`/api/profile`, `/api/directory`, `/api/connections`, `/api/jobs`, `/api/mentors`, `/api/mentorship/bookings`, `/api/events`, `/api/events/[eventId]/rsvp`, `/api/messages`, `/api/notifications`).
- `tests/unit/phase4-schemas.test.ts` — CSV formula-injection neutralization (`CWE-1236`), slug helper, organization/member/partnership/startup Zod schemas.
- `tests/integration/phase4-api.test.ts` — Fail-closed `401` and `503` verification across `/api/organizations`, workspace members, partnerships, analytics CSV, `/api/startups`, and `/api/startups/reviews`.
- `tests/unit/phase5-6.test.ts` — Stripe HMAC-SHA256 verification (valid, tampered, wrong secret, expired, malformed), plan entitlements, deterministic job matching, prompt escaping, and GDPR/search schemas.
- `tests/integration/phase5-6-api.test.ts` — Fail-closed `401` on AI resume/recommendations/billing/GDPR routes, search `400`/`503`, and webhook `503` (unconfigured) / `400` (bad signature).

## 3. Planned Testing Expansion (Phases 3–7)
- Database integration tests against ephemeral Neon preview branches (migrations, pagination, cascades, race conditions).
- Authenticated RBAC tests mocking Clerk session states (`member`, `recruiter`, `moderator`, `admin`).
- Playwright end-to-end tests covering signup/login, feed CRUD, jobs, mentorship, events, and billing.
- Automated accessibility (`axe-core`) and Lighthouse CI performance budgets.
