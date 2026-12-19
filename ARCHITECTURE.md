# Nexivra — Architecture

## 1. Overview
Nexivra is a modular monolith built on **Next.js 14 (App Router)**, **TypeScript (strict)**, **Neon Serverless Postgres**, **Clerk Authentication**, **Cloudinary Media**, and **Google Gemini** (`@google/genai`).

The architecture intentionally avoids premature microservices while enforcing clear boundaries between HTTP/UI delivery, authentication/RBAC, validation, domain services, AI providers, and database repositories.

```mermaid
flowchart TB
  Client["Browser / Next.js Client Components"]
  MW["middleware.ts (Clerk + x-request-id)"]
  App["App Router Pages & Route Handlers"]
  Actions["lib/serveractions.ts"]
  Auth["lib/auth/session.ts (Clerk + RBAC)"]
  Val["lib/validation/schemas.ts (Zod)"]
  RL["lib/security/rate-limit.ts"]
  Media["lib/security/media.ts (Magic Bytes + Cloudinary)"]
  AI["lib/ai/service.ts -> GeminiProvider"]
  Repos["lib/db/repositories/*"]
  Neon["Neon Serverless Postgres"]
  Obs["lib/observability/logger.ts + /api/health"]

  Client --> MW --> App
  Client --> Actions
  App --> Auth
  App --> RL
  App --> Val
  Actions --> Auth
  Actions --> RL
  Actions --> Val
  App --> AI
  App --> Media
  Actions --> Media
  App --> Repos
  Actions --> Repos
  Repos --> Neon
  App --> Obs
  Actions --> Obs
```

## 2. Directory Layout
| Path | Responsibility |
|---|---|
| `app/layout.tsx`, `app/page.tsx` | Root shell (`AuthProvider`, `Navbar`, Sonner `Toaster`) and server-rendered workspace page |
| `app/api/health/route.ts` | Live readiness/health probe checking DB connectivity & env configuration |
| `app/api/posts/**` | Version-clean REST API for feed listing, creation, deletion, likes, dislikes, comments |
| `app/api/gemini/**` | Authenticated, rate-limited AI Career Coach & StartupVarsity Pitch Review routes |
| `components/auth/` | Real Clerk client provider with safe fallback when keys are unconfigured |
| `components/*.tsx` | UI modules (Feed, Post, SocialOptions, AICoachTab, StartupTab, PerformanceTab, preview tabs) |
| `lib/config/env.ts` | Lazy Zod-validated environment config and feature readiness flags |
| `lib/auth/session.ts` | Server-side Clerk session resolver, `requireAuth()`, `assertRole()`, `assertOwnerOrAdmin()` |
| `lib/db/client.ts` | `@neondatabase/serverless` HTTP client factory and DB health check |
| `lib/db/migrations/` | Versioned, backward-compatible PostgreSQL SQL migrations |
| `lib/db/migrate.ts` | Idempotent CLI migration runner (`npm run db:migrate`) |
| `lib/db/repositories/` | Parameterized SQL data access layer (`users`, `posts`, `audit`) |
| `lib/ai/` | Provider interface, `GeminiProvider` (Interactions API), versioned prompts, usage logging |
| `lib/security/` | Sliding-window rate limiter & image magic-byte validator / Cloudinary uploader |
| `lib/http/errors.ts` | Typed `AppError` hierarchy and centralized `handleApiError()` |
| `lib/observability/logger.ts` | Structured JSON logger with recursive sensitive-field redaction |
| `lib/validation/schemas.ts` | Shared Zod schemas for API routes and server actions |
| `types/domain.ts` | Shared canonical DTOs and domain interfaces |
| `tests/` | Vitest unit and Route Handler integration tests |

## 3. Key Architectural Decisions
1. **Removed Webpack Mock Aliases (MongoDB → Neon Truth Alignment):**
   The previous repository aliased `mongoose` to `lib/mock-mongoose.ts` (which actually ran Neon Postgres SQL) and `@clerk/nextjs` to mock files returning a hardcoded demo user. Those shims and webpack aliases were removed completely. Nexivra now directly targets Neon Serverless Postgres and real Clerk authentication.
2. **Fail-Closed Defaults:**
   Missing secrets never trigger simulated login or fake `200 OK` AI responses. Server routes return `401` (unauthenticated) or `503` (unconfigured dependency), and `/api/health` accurately reports `"degraded"` or `"unhealthy"`.
3. **Single-Query Feed Rendering & Batched Relations:**
   `app/page.tsx` fetches the authenticated user and feed once and passes counts into `Sidebar` (eliminating duplicate queries). `listPosts()` uses cursor pagination with `LIMIT` and fetches `likes` and `comments` strictly via `WHERE post_id = ANY($1)`.
4. **AI Provider Abstraction:**
   Business logic calls `lib/ai/service.ts`, which depends on the `AIProvider` interface (`lib/ai/provider.ts`). `GeminiProvider` uses `@google/genai` `interactions.create` with `store: false`, bounded timeouts, and one transient retry.
5. **Backward-Compatible Schema Evolution:**
   Existing `users`, `posts`, `likes`, and `comments` table/column names are preserved. New capabilities use additive `ALTER TABLE ... ADD COLUMN IF NOT EXISTS` and new normalized tables in `lib/db/migrations/001_initial_schema.sql`.
