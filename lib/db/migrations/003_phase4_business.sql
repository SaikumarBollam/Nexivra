-- =============================================================================
-- Nexivra PostgreSQL Schema — Migration 003 (Phase 4 Business Capabilities)
-- Strictly additive & idempotent. Extends organizations, adds B2B partnerships,
-- and adds indexes for organizations, startups, and saved AI pitch reviews.
-- =============================================================================

ALTER TABLE organizations ADD COLUMN IF NOT EXISTS size_band VARCHAR(64);
ALTER TABLE organizations ADD COLUMN IF NOT EXISTS location VARCHAR(255);
ALTER TABLE organizations ADD COLUMN IF NOT EXISTS products_services TEXT[] NOT NULL DEFAULT '{}';

CREATE TABLE IF NOT EXISTS organization_partnerships (
  id VARCHAR(255) PRIMARY KEY,
  requester_org_id VARCHAR(255) NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  target_org_id VARCHAR(255) NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  proposal_type VARCHAR(32) NOT NULL CHECK (proposal_type IN ('partnership', 'vendor', 'referral', 'joint_venture')),
  message TEXT NOT NULL,
  status VARCHAR(32) NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'rejected')),
  created_by VARCHAR(255) REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CHECK (requester_org_id <> target_org_id)
);

CREATE INDEX IF NOT EXISTS idx_org_members_user
  ON organization_members(user_id);

CREATE INDEX IF NOT EXISTS idx_org_partnerships_target_status
  ON organization_partnerships(target_org_id, status);

CREATE INDEX IF NOT EXISTS idx_org_partnerships_requester
  ON organization_partnerships(requester_org_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_startups_created
  ON startups(created_at DESC);

CREATE INDEX IF NOT EXISTS idx_pitch_reviews_user_created
  ON startup_pitch_reviews(user_id, created_at DESC);
