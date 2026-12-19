# Changelog

## [1.0.0] — 2026-12-19 (Phases 5, 6 & 7: AI Intelligence, Billing, GDPR & Ops)

### Added
- `lib/billing/plans.ts` (`free`, `professional`, `business`, `enterprise` entitlements + `computeJobMatchScore`), `lib/billing/stripe-webhook.ts` (HMAC-SHA256 verification with 5-minute replay protection).
- Repositories: `subscriptions.repository.ts`, `search.repository.ts` (unified global search + grounded job recommendations), `account.repository.ts` (GDPR JSON export + cascading deletion).
- `resume-review.v1` AI prompt + `runResumeReview()` + per-plan 24-hour AI quota enforcement (`countUserAIUsageToday`).
- Distributed Upstash Redis REST rate-limit adapter (`enforceDistributedRateLimit`) with graceful in-memory fallback.
- 7 new API routes: `/api/gemini/resume-review`, `/api/recommendations/jobs`, `/api/search`, `/api/billing/subscription`, `/api/billing/webhook`, `/api/account/export`, `DELETE /api/account`.
- PWA manifest (`app/manifest.ts`).
- UI upgrades: `AICoachTab` mode switcher (Chat | Resume & Skills-Gap | Matched Jobs), `ProfileTab` Plan/Quota card + GDPR Export/Delete controls, `PerformanceTab` Billing readiness badge.
- Tests: `tests/unit/phase5-6.test.ts`, `tests/integration/phase5-6-api.test.ts`.

## [0.4.0] — 2026-12-19 (Phase 4: Business Capabilities & Live StartupVarsity)

### Added
- Migration `lib/db/migrations/003_phase4_business.sql` extending `organizations`, creating `organization_partnerships`, and adding Phase 4 indexes.
- `lib/security/csv.ts` (`escapeCsvCell` with CWE-1236 formula-injection protection, `buildCsvDocument`, `slugifyOrganizationName`).
- Repositories: `organizations.repository.ts` and `startups.repository.ts`.
- 7 secured API routes: `/api/organizations`, `/api/organizations/[orgId]/members`, `/api/organizations/[orgId]/partnerships`, `/api/organizations/[orgId]/partnerships/[partnershipId]`, `/api/organizations/[orgId]/analytics` (JSON & CSV), `/api/startups`, and `/api/startups/reviews`.
- New `BusinessTab` UI (company pages, workspace team RBAC, B2B proposals, live analytics + CSV download) and **Business** nav tab.
- Phase 4 tests (`tests/unit/phase4-schemas.test.ts`, `tests/integration/phase4-api.test.ts`).

### Changed
- `StartupTab` upgraded to 100% live Postgres-backed startups directory + saved AI pitch audit history (eliminating the final static preview data array in the app).
- `POST /api/gemini/startup-review` now persists completed AI reviews to `startup_pitch_reviews` when `DATABASE_URL` is configured.

## [0.3.0] — 2026-12-19 (Phase 3: Professional Ecosystem)

### Added
- Migration `lib/db/migrations/002_phase3_indexes.sql` adding indexes for job applications, mentorship bookings, events, RSVPs, and direct messages.
- Neon Postgres repositories: `connections`, `jobs`, `mentorship`, `events`, `messages`, `notifications`, plus expanded `users` repository (`computeProfileCompleteness`, `updateUserProfile`, `listDirectoryMembers`).
- 14 secured Phase 3 API route handlers: `/api/profile`, `/api/directory`, `/api/connections`, `/api/connections/[requesterId]`, `/api/jobs`, `/api/jobs/[jobId]/applications`, `/api/jobs/[jobId]/applications/[applicationId]`, `/api/mentors`, `/api/mentorship/bookings`, `/api/mentorship/bookings/[bookingId]`, `/api/events`, `/api/events/[eventId]/rsvp`, `/api/messages`, `/api/notifications`.
- New UI components: `ProfileTab`, `MessagesTab`, `NotificationsMenu`, and responsive mobile tab navigation bar.
- Feed cursor-based **"Load More Posts"** pagination (`getFeedPage` + `GET /api/posts?cursor=`).
- Phase 3 unit tests (`tests/unit/phase3-schemas.test.ts`) and API integration tests (`tests/integration/phase3-api.test.ts`).

### Changed
- Upgraded `DirectoryTab`, `JobsTab` (with employer ATS pipeline drawer), `MentorshipTab` (with mentor onboarding + booking lifecycle), and `EventsTab` from hardcoded preview state to real Postgres-backed APIs.
- Replaced the remaining raw `<img>` tags in `DirectoryTab` and `MentorshipTab` with `ProfilePhoto`, resolving all ESLint warnings.

## [0.2.0] — 2026-12-19 (Phases 1 & 2: Production Foundation)

### Added
- Typed environment config (`lib/config/env.ts`) and `.env.example`.
- Domain DTOs (`types/domain.ts`), structured JSON logger with redaction (`lib/observability/logger.ts`), and centralized HTTP error handling (`lib/http/errors.ts`).
- Zod validation schemas (`lib/validation/schemas.ts`), bounded sliding-window rate limiter (`lib/security/rate-limit.ts`), and image magic-byte validator/uploader (`lib/security/media.ts`).
- Versioned, backward-compatible Neon Postgres schema (`lib/db/migrations/001_initial_schema.sql`), migration runner (`lib/db/migrate.ts`), DB client & health check (`lib/db/client.ts`), and repositories (`users`, `posts`, `audit`).
- Real Clerk server auth & RBAC (`lib/auth/session.ts`) and safe client `AuthProvider` / `AuthControls`.
- AI provider abstraction (`lib/ai/provider.ts`, `lib/ai/gemini-provider.ts`, `lib/ai/prompts.ts`, `lib/ai/service.ts`) using `@google/genai` Interactions API with `store: false`, prompt versioning, and prompt-injection delimiters.
- New API routes: `GET /api/health`, `GET/POST /api/posts`, `GET/DELETE /api/posts/[postId]`, `POST /api/posts/[postId]/comments`.
- Vitest test suite (`tests/unit/*`, `tests/integration/api-routes.test.ts`) and GitHub Actions CI workflow (`.github/workflows/ci.yml`).
- Full 11-document production documentation suite.

### Changed
- Upgraded `next` & `eslint-config-next` from `14.2.3` to `14.2.35`, `@google/genai` to `^3.8.0`; renamed package to `nexivra`.
- Hardened `next.config.mjs` with HTTP security headers and removed webpack mock aliases.
- Updated `middleware.ts` to use real `clerkMiddleware` when configured and emit `x-request-id`.
- Rewrote `lib/serveractions.ts` and all API routes with fail-closed auth, Zod validation, rate limiting, and audit logging.
- Updated `app/page.tsx`, `Sidebar`, `Feed`, `Post`, `PostDialog`, `SocialOptions`, `CommentInput`, `SearchInput`, `AICoachTab`, `StartupTab`, and `PerformanceTab` to fix bugs and eliminate fabricated metrics/fallbacks.
- Added honest Phase 3/4 preview banners on `DirectoryTab`, `JobsTab`, `MentorshipTab`, and `EventsTab`.

### Fixed
- IDOR vulnerability on `/api/posts/[postId]/like` and `/dislike`.
- Missing `await` on `GET /api/posts/[postId]/comments`.
- `getDatabaseMetrics()` always returning `0` comments.
- Double-slash URL and incorrect initial `liked` state in `SocialOptions.tsx`.
- Hardcoded `"You"` badge and wrong `@username` rendered on every post.
- Duplicate `getAllPosts()` fetch between `Sidebar` and `Feed`.

### Removed
- `lib/mock-mongoose.ts`, `lib/mock-clerk-client.tsx`, `lib/mock-clerk-server.ts`, `lib/db.ts`, and `models/*`.
- `mongoose` and `react-toastify` dependencies.
