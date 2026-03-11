-- =============================================================================
-- Nexivra PostgreSQL Schema — Migration 002 (Phase 3 Indexes)
-- Additive, idempotent indexes supporting Directory, Jobs/ATS, Mentorship,
-- Events, and Direct Messaging query paths.
-- =============================================================================

CREATE INDEX IF NOT EXISTS idx_job_applications_job_created
  ON job_applications(job_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_job_applications_applicant_created
  ON job_applications(applicant_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_mentorship_bookings_mentor_created
  ON mentorship_bookings(mentor_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_mentorship_bookings_mentee_created
  ON mentorship_bookings(mentee_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_events_created
  ON events(created_at DESC);

CREATE INDEX IF NOT EXISTS idx_event_rsvps_user
  ON event_rsvps(user_id);

CREATE INDEX IF NOT EXISTS idx_messages_sender_recipient_created
  ON messages(sender_id, recipient_id, created_at DESC);
