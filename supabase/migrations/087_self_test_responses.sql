-- ============================================================
-- Edugine — Self-paced tests (no host) and stored item responses
-- Run manually in Supabase SQL Editor, after 084–086. Safe to re-run.
-- ============================================================
-- 1. lessons.self_serve — a lesson a registered student takes alone from a
--    public link (/test/<slug>), e.g. «Карта: діагностика».
-- 2. sessions.student_id — set for a self-paced session: the student runs
--    it, host_id is the lesson owner. One unfinished session per student
--    per lesson, so closing the tab and coming back resumes it.
--    Such sessions are never deleted by Finish or by the cleanup jobs.
-- 3. content_items.item_code / cluster_code — stable codes from the
--    bulk-import tag {A7 G3}. Kept out of `data`, so students never see them.
-- 4. item_responses — one row per answered item, written on every answer
--    (not on Finish). Written only by server actions (service role).

-- ── 1. Self-serve lessons ───────────────────────────────────────────────────

ALTER TABLE lessons ADD COLUMN IF NOT EXISTS self_serve BOOLEAN NOT NULL DEFAULT false;
CREATE INDEX IF NOT EXISTS lessons_self_serve_idx ON lessons(slug) WHERE self_serve;

-- ── 2. Student sessions ─────────────────────────────────────────────────────

ALTER TABLE sessions
  ADD COLUMN IF NOT EXISTS student_id UUID REFERENCES profiles(id) ON DELETE CASCADE;

CREATE INDEX IF NOT EXISTS sessions_student_idx ON sessions(student_id, created_at DESC)
  WHERE student_id IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS sessions_one_open_per_student_lesson
  ON sessions(student_id, lesson_id)
  WHERE student_id IS NOT NULL AND status <> 'finished';

-- ── 3. Item codes ───────────────────────────────────────────────────────────

ALTER TABLE content_items
  ADD COLUMN IF NOT EXISTS item_code    TEXT,
  ADD COLUMN IF NOT EXISTS cluster_code TEXT;

CREATE INDEX IF NOT EXISTS content_items_item_code_idx ON content_items(item_code)
  WHERE item_code IS NOT NULL;

-- ── 4. Item responses ───────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS item_responses (
  id             UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  -- SET NULL: a response outlives its session / item (lesson or item deleted).
  session_id     UUID        REFERENCES sessions(id) ON DELETE SET NULL,
  student_id     UUID        NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  item_id        UUID        REFERENCES content_items(id) ON DELETE SET NULL,
  -- Copied at answer time, so the map still knows what was answered even if
  -- the item is later edited or deleted.
  item_code      TEXT,
  cluster_code   TEXT,
  mechanic_id    TEXT,
  activity_index INT,
  answer_raw     JSONB       NOT NULL DEFAULT '{}'::jsonb,
  auto_correct   BOOLEAN,
  answered_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (session_id, item_id)
);

CREATE INDEX IF NOT EXISTS item_responses_student_idx ON item_responses(student_id, answered_at DESC);
CREATE INDEX IF NOT EXISTS item_responses_session_idx ON item_responses(session_id);

ALTER TABLE item_responses ENABLE ROW LEVEL SECURITY;

-- No INSERT/UPDATE/DELETE policies: only server actions (service role) write.
DROP POLICY IF EXISTS "item_responses_select_own" ON item_responses;
CREATE POLICY "item_responses_select_own" ON item_responses
  FOR SELECT USING ((select auth.uid()) = student_id);

DROP POLICY IF EXISTS "item_responses_select_coordinator" ON item_responses;
CREATE POLICY "item_responses_select_coordinator" ON item_responses
  FOR SELECT USING ((select public.is_coordinator()));

-- ── 5. Cleanup never touches student sessions ───────────────────────────────
-- Same as 076, with `student_id IS NULL` on every delete.

CREATE OR REPLACE FUNCTION cleanup_abandoned_sessions()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  -- Waiting sessions nobody joined after 3 hours
  DELETE FROM sessions
  WHERE status = 'waiting'
    AND student_id IS NULL
    AND updated_at < NOW() - INTERVAL '3 hours';

  -- Close history for active sessions about to be swept as abandoned
  UPDATE session_history sh
  SET ended_at = NOW(), end_reason = 'abandoned'
  FROM sessions s
  WHERE sh.session_id = s.id
    AND sh.ended_at IS NULL
    AND s.status = 'active'
    AND s.student_id IS NULL
    AND s.updated_at < NOW() - INTERVAL '3 hours'
    AND NOT EXISTS (
      SELECT 1 FROM shared_activity_state sas
      WHERE sas.session_id = s.id
        AND sas.updated_at > NOW() - INTERVAL '3 hours'
    )
    AND NOT EXISTS (
      SELECT 1 FROM participant_progress pp
      WHERE pp.session_id = s.id
        AND pp.updated_at > NOW() - INTERVAL '3 hours'
    );

  -- Active sessions abandoned without an explicit End Lesson
  DELETE FROM sessions s
  WHERE s.status = 'active'
    AND s.student_id IS NULL
    AND s.updated_at < NOW() - INTERVAL '3 hours'
    AND NOT EXISTS (
      SELECT 1 FROM shared_activity_state sas
      WHERE sas.session_id = s.id
        AND sas.updated_at > NOW() - INTERVAL '3 hours'
    )
    AND NOT EXISTS (
      SELECT 1 FROM participant_progress pp
      WHERE pp.session_id = s.id
        AND pp.updated_at > NOW() - INTERVAL '3 hours'
    );

  -- Finished sessions that were not deleted by auto-delete (safety net)
  DELETE FROM sessions WHERE status = 'finished' AND student_id IS NULL;

  -- Safety net: session_history rows left open with no matching sessions row
  UPDATE session_history sh
  SET ended_at = NOW(), end_reason = 'abandoned'
  WHERE sh.ended_at IS NULL
    AND sh.started_at < NOW() - INTERVAL '3 hours'
    AND NOT EXISTS (
      SELECT 1 FROM sessions s WHERE s.id = sh.session_id
    );
END;
$$;

-- ── 6. Make the diagnostic lesson public by link — run by hand, e.g.:
--   UPDATE lessons SET self_serve = true, slug = 'karta-diagnostyka'
--   WHERE id = '<lesson id>';
-- Then the link is https://edugine.app/test/karta-diagnostyka
