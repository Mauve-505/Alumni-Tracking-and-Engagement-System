-- ============================================================
-- Migration 004: integrity constraints, deletion policy, indexes
-- and updated_at triggers. Safe to run more than once.
-- CHECK constraints are added NOT VALID so existing rows are not
-- rejected; new writes are still enforced.
-- ============================================================

-- Deletion policy: keep content when its creator is deleted.
ALTER TABLE posts DROP CONSTRAINT IF EXISTS posts_author_id_fkey;
ALTER TABLE posts ALTER COLUMN author_id DROP NOT NULL;
ALTER TABLE posts
  ADD CONSTRAINT posts_author_id_fkey FOREIGN KEY (author_id) REFERENCES users(id) ON DELETE SET NULL;

ALTER TABLE events DROP CONSTRAINT IF EXISTS events_created_by_fkey;
ALTER TABLE events ALTER COLUMN created_by DROP NOT NULL;
ALTER TABLE events
  ADD CONSTRAINT events_created_by_fkey FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL;

ALTER TABLE surveys DROP CONSTRAINT IF EXISTS surveys_created_by_fkey;
ALTER TABLE surveys ALTER COLUMN created_by DROP NOT NULL;
ALTER TABLE surveys
  ADD CONSTRAINT surveys_created_by_fkey FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL;

-- Range and cross-field checks
ALTER TABLE alumni_profiles DROP CONSTRAINT IF EXISTS alumni_profiles_graduation_year_check;
ALTER TABLE alumni_profiles
  ADD CONSTRAINT alumni_profiles_graduation_year_check
  CHECK (graduation_year IS NULL OR graduation_year BETWEEN 1900 AND 2100) NOT VALID;

ALTER TABLE education DROP CONSTRAINT IF EXISTS education_year_check;
ALTER TABLE education
  ADD CONSTRAINT education_year_check
  CHECK (year IS NULL OR year BETWEEN 1900 AND 2100) NOT VALID;

ALTER TABLE employment_history DROP CONSTRAINT IF EXISTS employment_history_dates_check;
ALTER TABLE employment_history
  ADD CONSTRAINT employment_history_dates_check
  CHECK (end_date IS NULL OR start_date IS NULL OR end_date >= start_date) NOT VALID;

ALTER TABLE posts DROP CONSTRAINT IF EXISTS posts_scheduled_check;
ALTER TABLE posts
  ADD CONSTRAINT posts_scheduled_check
  CHECK (status <> 'scheduled' OR scheduled_at IS NOT NULL) NOT VALID;

ALTER TABLE events DROP CONSTRAINT IF EXISTS events_time_check;
ALTER TABLE events
  ADD CONSTRAINT events_time_check
  CHECK (start_time IS NULL OR end_time IS NULL OR end_time > start_time) NOT VALID;

ALTER TABLE events DROP CONSTRAINT IF EXISTS events_target_batch_check;
ALTER TABLE events
  ADD CONSTRAINT events_target_batch_check
  CHECK (target_batch IS NULL OR target_batch BETWEEN 1900 AND 2200) NOT VALID;

ALTER TABLE survey_questions DROP CONSTRAINT IF EXISTS survey_questions_options_check;
ALTER TABLE survey_questions
  ADD CONSTRAINT survey_questions_options_check
  CHECK (
    question_type NOT IN ('single_choice', 'multiple_choice')
    OR (options IS NOT NULL AND jsonb_typeof(options) = 'array' AND jsonb_array_length(options) > 0)
  ) NOT VALID;

-- Indexes for joins and lookups used by the application
CREATE INDEX IF NOT EXISTS idx_rsvps_profile ON event_rsvps(profile_id);
CREATE INDEX IF NOT EXISTS idx_posts_author ON posts(author_id);
CREATE INDEX IF NOT EXISTS idx_events_creator ON events(created_by);
CREATE INDEX IF NOT EXISTS idx_surveys_creator ON surveys(created_by);
CREATE INDEX IF NOT EXISTS idx_survey_responses_profile ON survey_responses(profile_id);
CREATE INDEX IF NOT EXISTS idx_survey_answers_question ON survey_answers(question_id);
CREATE INDEX IF NOT EXISTS idx_audit_actor ON audit_log(actor_id);

-- Keep updated_at accurate for every writer, not just the API.
CREATE OR REPLACE FUNCTION set_updated_at() RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_alumni_profiles_updated_at ON alumni_profiles;
CREATE TRIGGER trg_alumni_profiles_updated_at
  BEFORE UPDATE ON alumni_profiles
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

DROP TRIGGER IF EXISTS trg_posts_updated_at ON posts;
CREATE TRIGGER trg_posts_updated_at
  BEFORE UPDATE ON posts
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

DROP TRIGGER IF EXISTS trg_events_updated_at ON events;
CREATE TRIGGER trg_events_updated_at
  BEFORE UPDATE ON events
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();
