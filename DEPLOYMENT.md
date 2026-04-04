# Nexivra — Deployment Guide

## 1. Prerequisites
- Node.js `>= 20.x`
- Neon Serverless Postgres project (with pooled `-pooler` connection string)
- Clerk application (Production & Development instances)
- Google AI Studio API key (`GEMINI_API_KEY`)
- Cloudinary account (`CLOUD_NAME`, `API_KEY`, `API_SECRET`)

## 2. First-Time Production Setup
1. **Configure Environment Variables** in Vercel Project Settings (see [ENVIRONMENT_VARIABLES.md](ENVIRONMENT_VARIABLES.md)).
   Use separate keys for **Preview** and **Production** environments.
2. **Test Migration on a Neon Preview Branch:**
   ```bash
   DATABASE_URL="postgresql://..." npm run db:migrate
   ```
   Verify `schema_migrations` records `001_initial_schema.sql` and existing `users`, `posts`, `likes`, `comments` rows are untouched.
3. **Apply Migration to Production Neon Branch:**
   Take a Neon snapshot/branch point note (Instant Restore), then run `DATABASE_URL="$PROD_DATABASE_URL" npm run db:migrate`.
4. **Configure Clerk Allowed Origins:**
   Add `https://nexivra-social.vercel.app` (and your custom domain) to Clerk dashboard domains.
5. **Deploy via Vercel:**
   Merge to `main` after GitHub Actions CI (`typecheck`, `lint`, `test`, `build`) passes.

## 3. Post-Deployment Verification Checklist
- [ ] `GET https://<domain>/api/health` returns HTTP `200` with `status: "healthy"` and all 4 services `true`.
- [ ] Sign in / Sign out flow works via Clerk modal and updates `Sidebar` + `Navbar`.
- [ ] Creating, searching, liking, unliking, commenting on, and deleting a post persists across hard reloads.
- [ ] Uploading a valid PNG/JPEG works; uploading an oversized (>5 MB) or renamed non-image fails cleanly with HTTP `400`.
- [ ] AI Coach and Startup Review return structured Gemini responses with `model`, `promptVersion`, and disclaimer.
- [ ] Unauthenticated `POST /api/posts/<id>/like` and `POST /api/gemini/coach` return HTTP `401`.
- [ ] Security headers (`X-Content-Type-Options`, `X-Frame-Options`, `Strict-Transport-Security`) appear in response headers.

## 4. Rollback Procedure
- **Application rollback:** Promote the previous known-good Vercel deployment from the Deployments dashboard.
- **Database rollback:** Migration `001_initial_schema.sql` is strictly additive (`IF NOT EXISTS`). If recovery is required, use **Neon Instant Restore (PITR)** to restore or branch from a timestamp prior to the migration.
