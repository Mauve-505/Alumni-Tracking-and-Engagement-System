-- ============================================================
-- Migration 005: persisted profile fields and census review.
-- Safe to run more than once.
-- ============================================================

ALTER TABLE alumni_profiles ADD COLUMN IF NOT EXISTS middle_name VARCHAR(100);

CREATE TABLE IF NOT EXISTS census_submissions (
  id SERIAL PRIMARY KEY,
  profile_id INTEGER NOT NULL REFERENCES alumni_profiles(id) ON DELETE CASCADE,
  payload JSONB NOT NULL,
  status VARCHAR(10) NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'applied', 'rejected')),
  review_note TEXT,
  reviewed_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  reviewed_at TIMESTAMP,
  created_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_census_status ON census_submissions(status, created_at);
CREATE INDEX IF NOT EXISTS idx_census_profile ON census_submissions(profile_id);
