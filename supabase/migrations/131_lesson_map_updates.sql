-- 131: «Update map» after a live lesson (stage 3a, owner 2026-12-21).
-- One row when a tutor has updated (or reviewed) a student's map after one
-- live lesson, so the lesson history shows «✓ updated» / «map not updated».
-- session_id has no foreign key on purpose: live sessions are deleted after
-- the lesson, the results (live_lesson_results, 106) and this mark stay.
-- Written and read only by server code (service role): no policies.

CREATE TABLE IF NOT EXISTS lesson_map_updates (
  session_id  UUID        NOT NULL,
  student_id  UUID        NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  updated_by  UUID        REFERENCES profiles(id) ON DELETE SET NULL,
  changes     INT         NOT NULL DEFAULT 0,
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (session_id, student_id)
);

ALTER TABLE lesson_map_updates ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON lesson_map_updates FROM anon, authenticated;
