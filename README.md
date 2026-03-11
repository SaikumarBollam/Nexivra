# Nexivra

An AI-powered professional networking, recruitment, mentorship, events, startup, and B2B collaboration platform built with **Next.js 14 (App Router)**, **TypeScript**, **Neon Serverless Postgres**, **Clerk Authentication**, **Google Gemini**, **Cloudinary**, and **Tailwind CSS / shadcn/ui**.

- **Live Deployment:** [nexivra-one.vercel.app](https://nexivra-one.vercel.app/)
- **Version:** `1.0.0` (Phases 1–7 implemented)

## Core Modules
- **Feed & Community:** Create/delete text & validated image posts, reactions, comments, URL search (`?q=`), copy link/share, and cursor-based pagination.
- **Profiles & Directory:** Editable professional profiles with completeness indicator, directory filtering, and connection requests (`pending`, `accept`, `decline`).
- **Jobs & ATS:** Post and search job openings, submit applications, and manage candidates through an owner/admin Applicant Tracking pipeline.
- **Mentorship:** Mentor onboarding, searchable mentor directory, 1:1 session booking requests, and confirm/complete/cancel lifecycle.
- **Events:** Create virtual, in-person, or hybrid events with atomic RSVP toggling and real attendee counts.
- **Business & B2B Hub:** Organization/company pages, team workspace RBAC (`owner`, `admin`, `recruiter`, `member`), B2B partnership proposals, and live SQL analytics with formula-injection-safe CSV export.
- **StartupVarsity:** Live startup directory and Gemini-powered pitch validation with saved historical pitch audits.
- **Nexivra AI Intelligence:** Career Coach chat, Resume & Skills-Gap Analyzer (`resume-review.v1`), deterministic Skills-Based Job Matching grounded in real Postgres jobs, and per-plan daily AI quota enforcement.
- **Messaging & Notifications:** Two-pane direct messaging inbox and header notification bell with unread badges.
- **Commercial & Privacy Readiness:** Plan entitlements (`free`, `professional`, `business`, `enterprise`), cryptographically verified Stripe webhook (`HMAC-SHA256`), GDPR self-service JSON data export & account deletion, and PWA manifest (`/manifest.webmanifest`).
- **Live Telemetry:** `/api/health` readiness probe and live SQL `COUNT(*)` / query latency dashboard (`/?tab=performance`).

## Local Setup

1. **Install dependencies**
   ```bash
   npm install
   ```

2. **Configure environment variables**
   Copy `.env.example` to `.env.local` and fill in your credentials (see [ENVIRONMENT_VARIABLES.md](ENVIRONMENT_VARIABLES.md)):
   - `DATABASE_URL` — Neon Serverless Postgres pooled URL (`sslmode=require`)
   - `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` & `CLERK_SECRET_KEY` — Clerk authentication
   - `GEMINI_API_KEY` — Google Gemini API key (optional: `GEMINI_MODEL`)
   - `CLOUD_NAME`, `API_KEY`, `API_SECRET` — Cloudinary media uploads
   - Optional: `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN`

3. **Run database migrations** (test on a Neon preview branch first)
   ```bash
   npm run db:migrate
   ```

4. **Start the development server**
   ```bash
   npm run dev
   ```

## Quality Gates
```bash
npm run typecheck   # Strict TypeScript check
npm run lint        # ESLint / Next.js lint
npm test            # Vitest unit & API integration tests (50 tests)
npm run build       # Production Next.js standalone build
```

## Documentation Suite
- [ARCHITECTURE.md](ARCHITECTURE.md) — System design, data flow, and architectural decisions
- [PRODUCTION_READINESS.md](PRODUCTION_READINESS.md) — P0–P3 audit findings and closure status
- [SECURITY.md](SECURITY.md) — Auth, RBAC, IDOR/XSS/CSV/upload/prompt-injection controls
- [DATABASE_DESIGN.md](DATABASE_DESIGN.md) — Schema, migrations, indexes, backup & recovery
- [API_DOCUMENTATION.md](API_DOCUMENTATION.md) — Complete REST API reference (36 route handlers)
- [ENVIRONMENT_VARIABLES.md](ENVIRONMENT_VARIABLES.md) — Required and optional env vars
- [DEPLOYMENT.md](DEPLOYMENT.md) — Vercel + Neon deployment and rollback runbook
- [TESTING.md](TESTING.md) — Test commands and suite coverage
- [MONITORING.md](MONITORING.md) — Logging, health checks, AI telemetry, and SLOs
- [ROADMAP.md](ROADMAP.md) — Completed phases and external follow-ups
- [CHANGELOG.md](CHANGELOG.md) — Release history (`0.2.0` → `1.0.0`)
