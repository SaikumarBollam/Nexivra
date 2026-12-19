# Nexivra — Monitoring & Observability

## 1. Current Telemetry (Phase 1–2)
- **Structured JSON Logging (`lib/observability/logger.ts`):**
  Every log entry emits `{ timestamp, level, service: "nexivra", message, context? }` with automatic recursive redaction of credentials, tokens, cookies, API keys, and DB connection strings.
- **Request Correlation (`x-request-id`):**
  `middleware.ts` attaches `x-request-id` to requests and responses. Every API error envelope echoes `requestId` for log correlation.
- **Health & Readiness Probe (`GET /api/health`):**
  Executes `SELECT 1` against Neon Postgres when configured and reports service readiness flags (`auth`, `database`, `ai`, `media`). Returns HTTP `503` when a configured database fails its check.
- **Live Admin/Platform Telemetry Tab (`/?tab=performance`):**
  Displays live `SELECT COUNT(*)` counts (`users`, `posts`, `comments`, `likes`), query latency history, and service readiness badges. All previously hardcoded metrics were removed.
- **Audit & AI Usage Persistence:**
  `audit_logs` records mutating actions (`post.created`, `post.deleted`, `comment.created`).
  `ai_usage_logs` records model, prompt version, token counts, latency, and status/error code per AI call.

## 2. Target SLOs (Establish Baseline Once Live Traffic Runs)
| Metric | Initial Target |
|---|---|
| Availability (`GET /api/health` & core reads) | `>= 99.9%` monthly |
| API Latency (non-AI endpoints, p95) | `< 500 ms` (warm compute) |
| Database Query Latency (feed page, p95) | `< 150 ms` (warm compute) |
| Error Rate (5xx / total requests) | `< 0.5%` |
| AI Endpoint Timeout Budget | `25,000 ms` (1 bounded transient retry) |

## 3. Recommended Production Integrations (Phase 7)
- Error tracking & alerting: **Sentry** (`@sentry/nextjs`) with source maps and PII scrubbing.
- Uptime monitoring: Poll `GET /api/health` every 60s and alert on `503` or `status !== "healthy"`.
- Log aggregation: Vercel Log Drains → Datadog / Better Stack / Axiom.
- AI cost alerts: Daily aggregation query on `ai_usage_logs` by `model`, `feature`, and `user_id`.
