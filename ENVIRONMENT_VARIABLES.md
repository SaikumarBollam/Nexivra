# Nexivra — Environment Variables

Copy `.env.example` to `.env.local` for local development. Configure the same variables inside Vercel Project Settings (separated by Preview vs. Production environments). **Never commit `.env*` files containing real secrets.**

| Variable | Required | Scope | Description |
|---|---|---|---|
| `NEXT_PUBLIC_APP_URL` | Recommended | Client/Server | Canonical app origin (e.g., `https://nexivra-social.vercel.app`) |
| `DATABASE_URL` | **Yes** | Server | Neon Serverless Postgres connection string (use `-pooler` endpoint with `sslmode=require`) |
| `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` | **Yes** | Client/Server | Clerk publishable key (`pk_test_...` / `pk_live_...`) |
| `CLERK_SECRET_KEY` | **Yes** | Server | Clerk secret key (`sk_test_...` / `sk_live_...`) |
| `GEMINI_API_KEY` | Feature | Server | Google Gemini API key for AI Career Coach and StartupVarsity pitch analysis |
| `GEMINI_MODEL` | Optional | Server | Override default Gemini model (`gemini-4-hydrogen`) |
| `CLOUD_NAME` | Feature | Server | Cloudinary cloud name for validated post image uploads |
| `API_KEY` | Feature | Server | Cloudinary API key |
| `API_SECRET` | Feature | Server | Cloudinary API secret |
| `UPSTASH_REDIS_REST_URL` | Optional | Server | Enables distributed Redis rate limiting across serverless instances (falls back to in-memory) |
| `UPSTASH_REDIS_REST_TOKEN` | Optional | Server | Bearer token for Upstash Redis REST pipeline |
| `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` | Optional | Client/Server | Stripe publishable key for commercial checkout |
| `STRIPE_SECRET_KEY` | Feature | Server | Stripe server secret key |
| `STRIPE_WEBHOOK_SECRET` | Feature | Server | Stripe webhook signing secret (`whsec_...`) required for `POST /api/billing/webhook` |

## Behavior When Variables Are Unset
- **Build time:** `next build` succeeds cleanly without live secrets.
- **Runtime:**
  - Missing `DATABASE_URL`: Feed renders an honest setup notice; DB APIs return `503 DATABASE_NOT_CONFIGURED`.
  - Missing Clerk keys: App loads read-only with "Auth Not Configured" button; all mutating and AI routes return `401 UNAUTHORIZED`.
  - Missing `GEMINI_API_KEY`: AI endpoints return `503 AI_NOT_CONFIGURED` (never fake `200 OK` responses).
  - Missing Cloudinary keys: Image upload requests return `503 MEDIA_NOT_CONFIGURED`.
