<div align="center">

![Nexivra — AI-Powered Professional & Business Ecosystem](docs/screenshots/nexivra-banner.png)

# Nexivra

**An AI-powered professional networking, recruitment, mentorship, events, startup, and B2B collaboration platform.**

[![Version](https://img.shields.io/badge/version-1.0.0-4F46E5?style=flat-square)](CHANGELOG.md)
[![Next.js](https://img.shields.io/badge/Next.js-14.2.35-000000?style=flat-square&logo=next.js&logoColor=white)](https://nextjs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?style=flat-square&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Neon Postgres](https://img.shields.io/badge/Neon-Serverless%20Postgres-00E599?style=flat-square&logo=postgresql&logoColor=0F172A)](https://neon.tech/)
[![Clerk](https://img.shields.io/badge/Auth-Clerk-6C47FF?style=flat-square&logo=clerk&logoColor=white)](https://clerk.com/)
[![Google Gemini](https://img.shields.io/badge/AI-Google%20Gemini-4285F4?style=flat-square&logo=google&logoColor=white)](https://ai.google.dev/)
[![Deployed on Vercel](https://img.shields.io/badge/Deployed%20on-Vercel-000000?style=flat-square&logo=vercel&logoColor=white)](https://nexivra-social.vercel.app/)

[Live Demo](https://nexivra-social.vercel.app/) · [Architecture](ARCHITECTURE.md) · [API Reference](API_DOCUMENTATION.md) · [Security](SECURITY.md) · [Deployment Guide](DEPLOYMENT.md)

</div>

---

## Live Deployment

- **Production URL:** [nexivra-social.vercel.app](https://nexivra-social.vercel.app/)
- **Version:** `1.0.0` (Phases 1–7 implemented — Neon Serverless Postgres + Clerk + Google Gemini + Cloudinary)

## Overview

**Nexivra** brings together professional networking, hiring workflows, mentorship, community events, startup validation, B2B team workspaces, and contextual AI intelligence inside a single full-stack Next.js 14 application backed by Neon Serverless Postgres and fail-closed server-side authorization.

## Screenshots

### Home Feed & Profile Sidebar
Real-time community feed with cursor-based pagination, validated media uploads, global search, and the redesigned Nexivra profile sidebar.
![Nexivra Home Feed](docs/screenshots/home-feed.png)

### Organizations & B2B Hub
Company pages, workspace role-based access control (`owner`, `admin`, `recruiter`, `member`), B2B partnership discovery, and live SQL analytics with CSV export.
![Nexivra Organizations & B2B Hub](docs/screenshots/business-hub.png)

### Nexivra AI Intelligence
Contextual career coaching chat, Resume & Skills-Gap analysis (`resume-review.v1`), and deterministic job matching grounded in live database listings.
![Nexivra AI Intelligence](docs/screenshots/ai-coach.png)

### Live Platform Telemetry
Real-time `/api/health` readiness probes, service status badges, parameterized SQL `COUNT(*)` table aggregates, and query latency monitoring with zero fabricated metrics.
![Nexivra Live Platform Telemetry](docs/screenshots/performance-dashboard.png)

> *Local preview screenshots above were captured without Clerk/Gemini keys configured in the screenshot session; live production deploys wire Clerk and Neon via Vercel Marketplace.*

## Core Platform Modules

- **Feed & Community:** Create and delete text or validated image posts (5 MB + magic-byte checks), reactions, threaded comments, URL search (`?q=`), copy link/share, and cursor-based pagination.
- **Profiles & Directory:** Editable professional profiles with completeness indicator, searchable member directory, and connection requests (`pending`, `accept`, `decline`).
- **Jobs & ATS:** Post and filter job openings, submit applications, and manage candidates through an owner/admin Applicant Tracking pipeline.
- **Mentorship:** Mentor onboarding, searchable mentor directory, 1:1 session booking requests, and confirm/complete/cancel lifecycle.
- **Events:** Create virtual, in-person, or hybrid events with atomic RSVP toggling and real attendee counts.
- **Business & B2B Hub:** Organization/company pages, team workspace RBAC (`owner`, `admin`, `recruiter`, `member`), B2B partnership proposals, and live SQL analytics with formula-injection-safe (`CWE-1236`) CSV export.
- **StartupVarsity:** Live startup directory and Gemini-powered pitch validation with persisted historical pitch audits.
- **Nexivra AI Intelligence:** Career Coach chat, Resume & Skills-Gap Analyzer (`resume-review.v1`), deterministic Skills-Based Job Matching grounded in real Postgres listings, and per-plan daily AI quota enforcement.
- **Messaging & Notifications:** Two-pane direct messaging inbox and header notification bell with unread badges.
- **Commercial & GDPR Privacy:** Plan entitlements (`free`, `professional`, `business`, `enterprise`), cryptographically verified Stripe webhook (`HMAC-SHA256`), GDPR self-service JSON data export & account deletion, and PWA manifest (`/manifest.webmanifest`).
- **Live Telemetry:** `/api/health` readiness probe and live SQL `COUNT(*)` / query latency dashboard (`/?tab=performance`).

## Tech Stack

| Layer | Technology |
|---|---|
| **Framework** | [Next.js 14 (App Router)](https://nextjs.org/) · [React 18](https://react.dev/) · [TypeScript](https://www.typescriptlang.org/) |
| **Database** | [Neon Serverless Postgres](https://neon.tech/) (pooled `DATABASE_URL` + versioned SQL migrations) |
| **Authentication** | [Clerk](https://clerk.com/) (server-verified sessions & fail-closed RBAC) |
| **AI Intelligence** | [Google Gemini (`@google/genai`)](https://ai.google.dev/) (provider abstraction + versioned prompts) |
| **Media Storage** | [Cloudinary](https://cloudinary.com/) (server-validated uploads) |
| **UI & Styling** | [Tailwind CSS](https://tailwindcss.com/) · [shadcn/ui](https://ui.shadcn.com/) · [Lucide Icons](https://lucide.dev/) · [Sonner](https://sonner.emilkowal.ski/) |
| **Validation & Testing** | [Zod](https://zod.dev/) · [Vitest](https://vitest.dev/) (unit & API integration suites) |
| **Hosting & CI** | [Vercel](https://vercel.com/) · GitHub Actions |

## Run Locally

1. **Clone the repository**
   ```bash
   git clone https://github.com/SaikumarBollam/Nexivra.git
   cd Nexivra
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Configure environment variables**
   Pull linked Vercel/Marketplace variables via `vercel env pull .env.local`, or copy `.env.example` to `.env.local` and fill in your credentials (see [ENVIRONMENT_VARIABLES.md](ENVIRONMENT_VARIABLES.md)):
   - `DATABASE_URL` — Neon Serverless Postgres pooled URL (`sslmode=require`)
   - `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` & `CLERK_SECRET_KEY` — Clerk authentication
   - `GEMINI_API_KEY` — Google Gemini API key (optional: `GEMINI_MODEL`)
   - `CLOUD_NAME`, `API_KEY`, `API_SECRET` — Cloudinary media uploads
   - Optional: `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN`

4. **Run database migrations** (test on a Neon preview branch first)
   ```bash
   npm run db:migrate
   ```

5. **Start the development server**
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

## Deployment

Nexivra is deployed on **Vercel** ([nexivra-social.vercel.app](https://nexivra-social.vercel.app/)) connected to **Neon Serverless Postgres** and **Clerk** via Vercel Marketplace. See [DEPLOYMENT.md](DEPLOYMENT.md) for migration safety steps, environment setup, and rollback instructions.

## Contributing

Contributions, bug reports, and feature ideas are welcome! Open an issue or submit a pull request against this repository to start a discussion.

## Author & Feedback

Built by **Saikumar Bollam** — if you have feedback or want to connect, reach out on [LinkedIn](https://www.linkedin.com/in/saikumarbollam/).
