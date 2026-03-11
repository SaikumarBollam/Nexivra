# Nexivra — Database Design

## 1. Engine & Connection Strategy
- **Database:** Neon Serverless PostgreSQL (`@neondatabase/serverless` over HTTPS for stateless serverless deployments).
- **Pooling:** Always configure `DATABASE_URL` with Neon's pooled endpoint hostname (`-pooler`) and `sslmode=require`.
- **Migrations:** Versioned, idempotent SQL files under `lib/db/migrations/` applied via `npm run db:migrate` (`lib/db/migrate.ts`), tracked in `schema_migrations`.

## 2. Schema Preservation Note
Migration `001_initial_schema.sql` preserves all existing production tables and column names from the initial Neon setup:
- `users(id, first_name, last_name, profile_photo, bio, created_at, updated_at)`
- `posts(id, description, user_id, image_url, created_at, updated_at)`
- `likes(post_id, user_id)`
- `comments(id, post_id, user_id, text_message, created_at, updated_at)`

Additional profile/RBAC columns are added non-destructively using `ALTER TABLE ... ADD COLUMN IF NOT EXISTS`.

## 3. Active Tables (Phase 1–2 Live)
- **`users`** — Synced from Clerk on write operations; stores `role`, `username`, `email`, `headline`, `bio`, `skills[]`, `graduation_year`, `degree`, `company`, `location`, `visibility`, `is_verified`.
- **`posts`** — Feed posts with `user_id` FK (`ON DELETE CASCADE`), `description`, optional `image_url`, `visibility`, `hashtags[]`.
- **`likes`** — Composite PK `(post_id, user_id)` preventing duplicate likes atomically via `ON CONFLICT DO NOTHING`.
- **`comments`** — Direct FK `post_id` and `user_id` (`ON DELETE CASCADE`) inserted atomically in one statement.
- **`audit_logs`** — Security & governance trail (`actor_id`, `action`, `resource_type`, `resource_id`, `metadata JSONB`, `ip_address`, `created_at`).
- **`ai_usage_logs`** — Tracks `feature`, `provider`, `model`, `prompt_version`, `input_tokens`, `output_tokens`, `total_tokens`, `latency_ms`, `status`, `error_code`.
- **`schema_migrations`** — Tracks applied SQL migration versions.

## 4. Active Tables (Phase 3–4 Live) & Phase 6 Foundation
Actively wired to repositories and API routes (with indexes in `002_phase3_indexes.sql` and `003_phase4_business.sql`):
- Networking: `connections` (self-connection prevented via `CHECK (requester_id <> recipient_id)`)
- Recruitment: `jobs`, `job_applications` (unique `(job_id, applicant_id)`)
- Mentorship: `mentors`, `mentorship_bookings`
- Events: `events`, `event_rsvps`
- Collaboration: `messages`, `notifications`
- Organizations & B2B: `organizations` (extended with `size_band`, `location`, `products_services`), `organization_members`, `organization_partnerships` (prevents self-org proposals via `CHECK`)
- Startups: `startups`, `startup_pitch_reviews`

Provisioned and ready for Phase 6 billing:
- Commercial: `subscriptions`

## 5. Key Indexes
- `idx_posts_created_at` (`created_at DESC`) — cursor-paginated feed ordering.
- `idx_posts_user_id` (`user_id`) — author profile lookup & FK cascade efficiency.
- `idx_comments_post_id_created_at` (`post_id, created_at DESC`) — batched comment fetch for visible feed pages.
- `idx_comments_user_id` (`user_id`) — FK delete/cascade efficiency.
- `idx_likes_user_id` (`user_id`) — FK lookups and user reaction queries.
- `idx_audit_logs_actor_created`, `idx_audit_logs_resource` — audit queries.
- `idx_ai_usage_user_created`, `idx_ai_usage_feature_created` — AI cost/quota monitoring.
- `idx_connections_recipient_status`, `idx_jobs_status_created`, `idx_messages_recipient_created`, `idx_notifications_user_unread`, `idx_subscriptions_owner`.

## 6. Backup & Recovery
- Leverage **Neon Instant Restore (PITR)** and protected production branches.
- Test schema migrations on a copy-on-write Neon preview branch before applying to `production`.
- Documented retention policies and user deletion cascades (`ON DELETE CASCADE`) ensure deleting a user removes their owned posts, likes, comments, messages, and notifications.
