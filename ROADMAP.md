# Nexivra — Transformation Roadmap

- [x] **Phase 1 — Audit & Stabilization**
  - Complete repository audit & P0–P3 classification (`PRODUCTION_READINESS.md`)
  - Remove webpack mock aliases (`mongoose`, `@clerk/nextjs`) and obsolete shim files
  - Upgrade `next` & `eslint-config-next` to `14.2.35` and `@google/genai` to `^3.8.0`
  - Fix likes double-slash URL, comments `await` bug, comment count metrics bug, post `"You"` badge / handle bug, and duplicate DB fetches
  - Remove fabricated telemetry cards and misleading simulation-mode responses
  - Standardize on `sonner` toast notifications

- [x] **Phase 2 — Core Production Readiness**
  - Real Clerk authentication + fail-closed RBAC (`lib/auth/session.ts`)
  - Versioned, backward-compatible Neon Postgres migration (`001_initial_schema.sql`) and CLI runner
  - Parameterized repositories with cursor pagination and batched relations
  - Zod input validation, sliding-window rate limiting, image magic-byte validation
  - Centralized error handling, structured redacting logger, `audit_logs`, `ai_usage_logs`, `/api/health`
  - AI provider abstraction (`GeminiProvider` with `store: false` and prompt injection delimiters)
  - Vitest unit & integration test suite + GitHub Actions CI workflow + 11 core docs

- [x] **Phase 3 — Professional Ecosystem (DB Persistence & Core Social)**
  - Wire `DirectoryTab` → `users` & `connections` repositories (profile edit, connect/accept/reject)
  - Wire `JobsTab` → `jobs` & `job_applications` repositories + employer ATS drawer
  - Wire `MentorshipTab` → `mentors` & `mentorship_bookings` repositories (mentor listing, booking, confirm/complete/cancel)
  - Wire `EventsTab` → `events` & `event_rsvps` repositories (create & real RSVP counts)
  - Wire `messages` & `notifications` inbox and header notification bell
  - Add cursor-based "Load More" pagination to Feed and responsive mobile navigation bar

- [x] **Phase 4 — Business Capabilities**
  - Company / organization pages & workspaces (`organizations`, `organization_members`, RBAC)
  - B2B partnership networking (`organization_partnerships`: partnership, vendor, referral, joint venture)
  - Wire `StartupTab` → `startups` & `startup_pitch_reviews` repositories (zero static sample cards remaining)
  - Exportable analytics reports (`JSON` & formula-injection-safe `CSV`) backed by real SQL aggregates

- [x] **Phase 5 — AI Intelligence Expansion**
  - Resume & skills-gap analyzer (`POST /api/gemini/resume-review`, `resume-review.v1`, human-review notice)
  - Grounded deterministic job matching (`GET /api/recommendations/jobs`) against real Postgres jobs
  - Unified global search (`GET /api/search`) across posts, members, jobs, organizations, and startups
  - Per-plan daily AI quota enforcement (`ai_usage_logs` + `subscriptions`)

- [x] **Phase 6 — Commercial Readiness & Privacy**
  - Plan entitlements (`free`, `professional`, `business`, `enterprise`) and `subscriptions` repository
  - Cryptographically verified Stripe webhook handler (`POST /api/billing/webhook`, HMAC-SHA256 + 5m replay protection)
  - GDPR self-service data export (`GET /api/account/export`) and account deletion (`DELETE /api/account`)

- [x] **Phase 7 — Operations & Platform Polish**
  - Upstash Redis REST distributed rate-limiting adapter with automatic in-memory fallback
  - PWA Web App Manifest (`app/manifest.ts`)
  - Automated CI workflow, structured logging, `/api/health` readiness across 5 services, and full docs suite
  - *External follow-up (requires live accounts):* Configure `.env.local`/Vercel secrets, run `npm run db:migrate`, add Playwright E2E and Sentry APM in production.
