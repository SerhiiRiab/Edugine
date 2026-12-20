-- ============================================================
-- Edugine — Exercises update the map (plan stage 8, variant A)
-- ============================================================
-- 1. set_map_codes: one competency-map code per activity (content set) —
--    a skill 'G11.3' or a whole topic 'G11'. Set by admins in the lesson
--    editor or over the API; validated by the app against map_clusters /
--    map_nodes. Like lessons.map_codes (103) it is hidden: no policy, so
--    anon / authenticated read nothing; server code uses the service role.
--    A set in several lessons has one code everywhere (it is the content's
--    skill). Deleted with the set.
--
-- 2. map_practice: what a live lesson result (106) told the map. One row
--    per live_lesson_results row of a signed-in student on a coded activity
--    with a score (correct of total): kind (production / recognition, from
--    the mechanic), outcome (success ≥ 80 %, struggle < 50 %, else neutral).
--    The state rules (lib/map/practice.ts) read these rows; written only by
--    server code (service role). The student reads their own.
--
-- 3. source 'practice' in the student map tables (see below).
--
-- Safe to re-run.

CREATE TABLE IF NOT EXISTS set_map_codes (
  set_id     UUID        PRIMARY KEY REFERENCES content_sets(id) ON DELETE CASCADE,
  code       TEXT        NOT NULL CHECK (code ~ '^[A-Z][0-9]+(\.[0-9]+)?$'),
  updated_by UUID        REFERENCES profiles(id) ON DELETE SET NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE set_map_codes ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON set_map_codes FROM anon, authenticated;

CREATE TABLE IF NOT EXISTS map_practice (
  result_id          UUID        PRIMARY KEY REFERENCES live_lesson_results(id) ON DELETE CASCADE,
  student_id         UUID        NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  code               TEXT        NOT NULL,
  kind               TEXT        NOT NULL CHECK (kind IN ('production', 'recognition')),
  outcome            TEXT        NOT NULL CHECK (outcome IN ('success', 'struggle', 'neutral')),
  correct            INT         NOT NULL,
  total              INT         NOT NULL,
  session_id         UUID        NOT NULL,
  answered_at        TIMESTAMPTZ NOT NULL,
  -- live_lesson_results.recorded_at this row was made from: a newer one
  -- (the student redid the activity) is read again.
  result_recorded_at TIMESTAMPTZ NOT NULL,
  created_at         TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS map_practice_student_idx ON map_practice(student_id, code, answered_at);

ALTER TABLE map_practice ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "map_practice_select_own" ON map_practice;
CREATE POLICY "map_practice_select_own" ON map_practice
  FOR SELECT TO authenticated USING (student_id = (SELECT auth.uid()));

REVOKE INSERT, UPDATE, DELETE ON map_practice FROM anon, authenticated;

-- 3. A new map source 'practice' = the state was changed by exercises in a
--    live lesson (beside test / lesson = the tutor's lesson form / tutor).
--    The rules count exercises since the last change that was NOT practice.
ALTER TABLE student_cluster_states DROP CONSTRAINT IF EXISTS student_cluster_states_source_check;
ALTER TABLE student_cluster_states ADD CONSTRAINT student_cluster_states_source_check
  CHECK (source IN ('test', 'lesson', 'tutor', 'practice'));
ALTER TABLE student_node_states DROP CONSTRAINT IF EXISTS student_node_states_source_check;
ALTER TABLE student_node_states ADD CONSTRAINT student_node_states_source_check
  CHECK (source IN ('test', 'lesson', 'tutor', 'practice'));
ALTER TABLE student_map_history DROP CONSTRAINT IF EXISTS student_map_history_source_check;
ALTER TABLE student_map_history ADD CONSTRAINT student_map_history_source_check
  CHECK (source IN ('test', 'lesson', 'tutor', 'practice'));
