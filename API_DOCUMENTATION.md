# Nexivra — API Documentation

All API routes return JSON, attach an `x-request-id` correlation header, and use a consistent error envelope:

```json
{
  "error": {
    "code": "VALIDATION_ERROR | UNAUTHORIZED | FORBIDDEN | NOT_FOUND | RATE_LIMITED | SERVICE_UNAVAILABLE | DATABASE_NOT_CONFIGURED | AI_NOT_CONFIGURED | MEDIA_NOT_CONFIGURED | INTERNAL_ERROR",
    "message": "Human-readable message safe for display",
    "requestId": "uuid",
    "details": {}
  }
}
```

---

## Health & Readiness

### `GET /api/health`
Public liveness/readiness endpoint (`Cache-Control: no-store`).
- **200 OK**: `{ status: "healthy" | "degraded", version, timestamp, database: { configured, ok, latencyMs }, services: { auth, database, ai, media } }`
- **503 Service Unavailable**: When `DATABASE_URL` is configured but connectivity check (`SELECT 1`) fails.

---

## Posts

### `GET /api/posts`
Returns cursor-paginated feed posts. Rate limit: `120 req/min/IP`.
- Query params:
  - `limit`: integer `1..50` (default `20`)
  - `cursor`: ISO 8601 timestamp (optional)
  - `q`: case-insensitive search term matching post text or author name (max 120 chars)
- **200 OK**: `{ items: PostDTO[], nextCursor: string | null, hasMore: boolean }`

### `POST /api/posts`
Creates a post. **Auth required**. Rate limit: `60 req/15m/user`.
- Body: `{ description: string (1..3000), imageDataUrl?: string (JPEG/PNG/WebP/GIF <= 5 MB) }`
- **201 Created**: `PostDTO`
- **400 / 401 / 429 / 503**

### `GET /api/posts/:postId`
Returns a single post with likes and comments.
- **200 OK**: `PostDTO`
- **400 / 404**

### `DELETE /api/posts/:postId`
Deletes a post. **Auth required** (owner, `moderator`, or `admin`). Rate limit: `60 req/15m/user`.
- **200 OK**: `{ message: "Post deleted successfully.", postId }`
- **401 / 403 / 404 / 429**

---

## Reactions (Likes)

### `GET /api/posts/:postId/like`
Returns user IDs who liked the post.
- **200 OK**: `{ likes: string[], count: number }`
- **400 / 404**

### `POST /api/posts/:postId/like`
Adds a like for the authenticated user (ignores request body to prevent IDOR). **Auth required**.
- **200 OK**: `{ message, likes: string[], count: number }`
- **401 / 404 / 429**

### `POST /api/posts/:postId/dislike`
Removes the authenticated user's like. **Auth required**.
- **200 OK**: `{ message, likes: string[], count: number }`
- **401 / 404 / 429**

---

## Comments

### `GET /api/posts/:postId/comments`
Lists comments for a post ordered newest first.
- **200 OK**: `{ comments: CommentDTO[], count: number }`
- **400 / 404 / 503**

### `POST /api/posts/:postId/comments`
Creates a comment. **Auth required**. Rate limit: `60 req/15m/user`.
- Body: `{ textMessage: string (1..1000) }`
- **201 Created**: `CommentDTO`
- **400 / 401 / 404 / 429**

---

## AI Intelligence Endpoints

### `POST /api/gemini/coach`
Runs Nexivra AI Career Coach (`coach.v1`). **Auth required**. Rate limit: `20 req/hour/user`.
- Body: `{ prompt: string (2..4000), context?: string (<= 1000) }`
- **200 OK**: `{ text, model, promptVersion, usage, disclaimer }`
- **400 / 401 / 429 / 503** (`AI_NOT_CONFIGURED` if `GEMINI_API_KEY` is unset)

### `POST /api/gemini/startup-review`
Runs Nexivra AI Venture Analyst (`startup-review.v1`). **Auth required**. Rate limit: `20 req/hour/user`.
- Body: `{ title: string (2..120), elevator: string (10..2000), market: string (2..500), model?: string (<= 500) }`
- **200 OK**: `{ review, model, promptVersion, usage, disclaimer }`
- **400 / 401 / 429 / 503** (`AI_NOT_CONFIGURED` if `GEMINI_API_KEY` is unset)

---

## Phase 3 — Professional Ecosystem Endpoints

### Profile & Directory
- `GET /api/profile` (**Auth**) — Returns authenticated user's profile and `profileCompleteness` (0–100); initializes row from Clerk if absent.
- `PATCH /api/profile` (**Auth**) — Updates `headline`, `bio`, `company`, `location`, `degree`, `graduationYear`, `skills[]`, and `visibility` (`public | network | private`).
- `GET /api/directory?q=&year=` (Optional auth) — Lists non-private members with connection status relative to viewer.

### Connections
- `GET /api/connections` (**Auth**) — Lists incoming pending connection requests.
- `POST /api/connections` (**Auth**) — Sends a connection request (`{ recipientId }`). Emits notification.
- `PATCH /api/connections/:requesterId` (**Auth**) — Accepts or rejects (`{ status: "accepted" | "rejected" }`).

### Jobs & Applicant Tracking (ATS)
- `GET /api/jobs?q=&type=` (Optional auth) — Lists open jobs with `applicantCount`, `hasApplied`, and `isOwner`.
- `POST /api/jobs` (**Auth**) — Publishes a new job listing.
- `GET /api/jobs/:jobId/applications` (**Auth**, job owner/admin only) — Lists candidate applications.
- `POST /api/jobs/:jobId/applications` (**Auth**) — Submits an application (`{ resumeUrl?, coverNote? }`).
- `PATCH /api/jobs/:jobId/applications/:applicationId` (**Auth**) — Updates application status (`submitted | reviewing | interview | offered | rejected | withdrawn`). Applicants may only withdraw; job owner/admin may advance status.

### Mentorship
- `GET /api/mentors?q=` — Lists active mentor profiles.
- `POST /api/mentors` (**Auth**) — Creates or updates the authenticated user's mentor listing.
- `GET /api/mentorship/bookings` (**Auth**) — Lists bookings where the user is either mentor or mentee.
- `POST /api/mentorship/bookings` (**Auth**) — Requests a 1:1 session (`{ mentorId, topic, scheduledDate, timeSlot, notes? }`).
- `PATCH /api/mentorship/bookings/:bookingId` (**Auth**) — Confirms/completes (mentor/admin) or cancels (participant/admin).

### Events
- `GET /api/events?q=&type=` (Optional auth) — Lists events with exact `attendeesCount` and `isRegistered`.
- `POST /api/events` (**Auth**) — Creates an event and auto-RSVPs the host.
- `POST /api/events/:eventId/rsvp` (**Auth**) — Atomically toggles RSVP status and returns `{ registered, attendeesCount }`.

### Messaging & Notifications
- `GET /api/messages` (**Auth**) — Lists conversation summaries with unread counts.
- `GET /api/messages?peerId=<id>` (**Auth**) — Marks unread messages from `peerId` as read and returns the thread.
- `POST /api/messages` (**Auth**) — Sends a direct message (`{ recipientId, body }`) and creates a notification.
- `GET /api/notifications` (**Auth**) — Lists notifications and `unreadCount`.
- `PATCH /api/notifications` (**Auth**) — Marks one (`{ notificationId }`) or all notifications read.

---

## Phase 4 — Business Capabilities & StartupVarsity Endpoints

### Organizations & Workspaces
- `GET /api/organizations?q=&industry=` (Optional auth) — Lists organizations with `memberCount`, `openJobsCount`, and `viewerRole`.
- `POST /api/organizations` (**Auth**) — Creates an organization page and assigns creator as `owner`.
- `GET /api/organizations/:orgId/members` (**Auth**, org member or global admin) — Lists workspace members and roles.
- `POST /api/organizations/:orgId/members` (**Auth**, org `owner`/`admin` or global admin) — Adds/updates member role (`admin | recruiter | member`; cannot modify `owner`).

### B2B Partnerships
- `GET /api/organizations/:orgId/partnerships` (**Auth**, org member or global admin) — Lists incoming and outgoing proposals.
- `POST /api/organizations/:orgId/partnerships` (**Auth**, org `owner`/`admin`) — Sends a B2B proposal (`partnership | vendor | referral | joint_venture`).
- `PATCH /api/organizations/:orgId/partnerships/:partnershipId` (**Auth**, target org `owner`/`admin`) — Accepts or declines an incoming proposal.

### Organization Analytics
- `GET /api/organizations/:orgId/analytics` (**Auth**, org `owner`/`admin`/`recruiter` or global admin) — Real SQL aggregates (`memberCount`, `openJobsCount`, `totalApplications`, `applicationsByStatus`, `partnershipsAccepted`, `partnershipsPending`).
- Append `?format=csv` for a formula-injection-neutralized (`CWE-1236`) CSV download.

### StartupVarsity
- `GET /api/startups?q=&stage=` — Lists community startups from Postgres.
- `POST /api/startups` (**Auth**) — Publishes a startup profile.
- `GET /api/startups/reviews` (**Auth**) — Returns authenticated founder's saved AI pitch reviews (automatically saved on `POST /api/gemini/startup-review` when `DATABASE_URL` is configured).

---

## Phases 5 & 6 — AI Intelligence, Search, Billing & GDPR Privacy

- `POST /api/gemini/resume-review` (**Auth**, quota + distributed rate limited) — Resume & skills-gap analysis (`resume-review.v1`, anti-hallucination & human-review notice).
- `GET /api/recommendations/jobs` (**Auth**) — Ranks real open Postgres jobs deterministically against the user's profile skills and location.
- `GET /api/search?q=` (Optional auth) — Unified global search across posts, non-private members, open jobs, organizations, and startups.
- `GET /api/billing/subscription` (**Auth**) — Returns current plan entitlements, 24h AI usage count, and billing configuration flag.
- `POST /api/billing/webhook` (Stripe HMAC-SHA256 verified) — Verifies `stripe-signature` with 5-minute replay protection; idempotently updates `subscriptions` on `customer.subscription.*` events.
- `GET /api/account/export` (**Auth**, rate limited `5/hr`) — Downloads a full JSON export of the authenticated user's application data.
- `DELETE /api/account` (**Auth**, rate limited `3/hr`) — Requires `{ confirmation: "DELETE MY ACCOUNT" }`; permanently deletes database records via `ON DELETE CASCADE`.
