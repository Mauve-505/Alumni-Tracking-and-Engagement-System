-- ============================================================
-- Migration 000: applied-version ledger.
-- The migration runner also ensures this table exists before it
-- reads the ledger, so this file is safe to run on its own.
-- ============================================================

CREATE TABLE IF NOT EXISTS schema_migrations (
  version TEXT PRIMARY KEY,
  applied_at TIMESTAMP NOT NULL DEFAULT NOW()
);
