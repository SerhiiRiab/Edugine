-- ============================================================
-- Edugine — Live lesson results (stage 2a)
-- ============================================================
-- A live session's per-student results (participant_progress) were deleted
-- with the session (CASCADE) when the host pressed Finish, or when the
-- cleanup swept an abandoned one (a host who just closed the window). This
-- keeps them:
--
--   live_lesson_results — one row per participant per activity: who (the
--   name from the session; the student account when one played signed in),
--   which activity (lesson, set, mechanic, title snapshot), the result the
--   activity stored (score, correct / incorrect / total, and the raw state =
--   the answer details the mechanic keeps, e.g. Swipe Battle's swipes).
--
-- Written AT ONCE, not on Finish: a trigger on participant_progress copies
-- a row whenever an activity saves a participant's result (the mechanics
-- save it when the student finishes the activity; host-awarded points too).
-- So nothing depends on the host pressing Finish. A BEFORE DELETE trigger
-- on sessions is a safety net (e.g. progress written before this migration
-- ran) and refreshes everything once more before CASCADE removes it.
-- App code doesn't change. Self-paced tests (student_id set) keep
-- item_responses (087), so they're skipped.
--
-- session_id / participant_id are NOT foreign keys: the rows outlive them.
--
-- Student account: session_participants.user_id is set by a trigger from
-- auth.uid() on insert (never from the client, which could send anyone's
-- id) and can't be changed later. Results link to it only when that
-- profile is a student.
--
-- RLS: the host and the lesson's owner read their results; a student reads
-- their own. No write policies: only the trigger (SECURITY DEFINER) writes.
-- Safe to re-run.

-- ── Who played: the account behind a participant ─────────────────────────────

ALTER TABLE session_participants
  ADD COLUMN IF NOT EXISTS user_id UUID REFERENCES profiles(id) ON DELETE SET NULL;

CREATE OR REPLACE FUNCTION public.session_participants_set_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    NEW.user_id := (SELECT auth.uid());
  ELSE
    NEW.user_id := OLD.user_id;
  END IF;
  RETURN NEW;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.session_participants_set_user() FROM PUBLIC;

DROP TRIGGER IF EXISTS session_participants_set_user ON session_participants;
CREATE TRIGGER session_participants_set_user
  BEFORE INSERT OR UPDATE ON session_participants
  FOR EACH ROW EXECUTE FUNCTION public.session_participants_set_user();

-- ── The results table ────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS live_lesson_results (
  id                 UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id         UUID        NOT NULL,
  host_id            UUID        NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  lesson_id          UUID        REFERENCES lessons(id) ON DELETE SET NULL,
  set_id             UUID        REFERENCES content_sets(id) ON DELETE SET NULL,
  mechanic_id        TEXT,
  activity_index     INT         NOT NULL,
  activity_title     TEXT        NOT NULL DEFAULT '',
  participant_id     UUID        NOT NULL,
  participant_name   TEXT        NOT NULL,
  student_id         UUID        REFERENCES profiles(id) ON DELETE SET NULL,
  score              INT         NOT NULL DEFAULT 0,
  correct            INT,
  incorrect          INT,
  total              INT,
  answers            JSONB       NOT NULL DEFAULT '{}',
  answered_at        TIMESTAMPTZ,
  session_started_at TIMESTAMPTZ,
  recorded_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (session_id, participant_id, activity_index)
);

CREATE INDEX IF NOT EXISTS live_lesson_results_host_idx    ON live_lesson_results(host_id, recorded_at DESC);
CREATE INDEX IF NOT EXISTS live_lesson_results_lesson_idx  ON live_lesson_results(lesson_id, recorded_at DESC);
CREATE INDEX IF NOT EXISTS live_lesson_results_student_idx ON live_lesson_results(student_id, recorded_at DESC) WHERE student_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS live_lesson_results_session_idx ON live_lesson_results(session_id);

ALTER TABLE live_lesson_results ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "live_lesson_results_select_staff" ON live_lesson_results;
CREATE POLICY "live_lesson_results_select_staff" ON live_lesson_results
  FOR SELECT USING (
    host_id = (SELECT auth.uid())
    OR EXISTS (
      SELECT 1 FROM lessons l
      WHERE l.id = live_lesson_results.lesson_id AND l.owner_id = (SELECT auth.uid())
    )
  );

DROP POLICY IF EXISTS "live_lesson_results_select_student" ON live_lesson_results;
CREATE POLICY "live_lesson_results_select_student" ON live_lesson_results
  FOR SELECT USING (student_id = (SELECT auth.uid()));

REVOKE INSERT, UPDATE, DELETE ON live_lesson_results FROM anon, authenticated;

-- ── Save a session's results ────────────────────────────────────────────────
-- p_participant_id / p_activity_index NULL = all of them.

-- 106 first had a one-argument version; drop it so re-runs keep one function.
DROP FUNCTION IF EXISTS public.save_live_lesson_results(UUID);

CREATE OR REPLACE FUNCTION public.save_live_lesson_results(
  p_session_id     UUID,
  p_participant_id UUID DEFAULT NULL,
  p_activity_index INT  DEFAULT NULL
)
RETURNS INT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  s         sessions%ROWTYPE;
  v_lesson  UUID;
  n_rows    INT;
BEGIN
  SELECT * INTO s FROM sessions WHERE id = p_session_id;
  IF NOT FOUND OR s.student_id IS NOT NULL THEN
    RETURN 0;
  END IF;
  -- The session can be going because its host's account or its lesson is
  -- being deleted (CASCADE): then there is no one to keep them for / no
  -- lesson to point at, and a row pointing at it would fail the delete.
  IF NOT EXISTS (SELECT 1 FROM profiles WHERE id = s.host_id) THEN
    RETURN 0;
  END IF;
  SELECT id INTO v_lesson FROM lessons WHERE id = s.lesson_id;

  WITH acts AS (
    -- activity_index = the activity's place in the lesson (position order),
    -- as the player and host count it.
    SELECT (row_number() OVER (ORDER BY la.position, la.id) - 1)::INT AS idx,
           la.content_set_id, la.mechanic_id
    FROM lesson_activities la
    WHERE s.lesson_id IS NOT NULL AND la.lesson_id = s.lesson_id
  )
  INSERT INTO live_lesson_results AS r (
    session_id, host_id, lesson_id, set_id, mechanic_id, activity_index, activity_title,
    participant_id, participant_name, student_id,
    score, correct, incorrect, total, answers, answered_at, session_started_at, recorded_at
  )
  SELECT
    s.id, s.host_id, v_lesson,
    cs.id,
    COALESCE(a.mechanic_id, CASE WHEN s.lesson_id IS NULL THEN s.mechanic_id END),
    pp.activity_index,
    COALESCE(cs.title, ''),
    sp.id, sp.nickname,
    CASE WHEN pr.role = 'student' THEN pr.id END,
    pp.score,
    CASE WHEN jsonb_typeof(pp.state->'correct') = 'number' THEN (pp.state->>'correct')::NUMERIC::INT
         WHEN jsonb_typeof(pp.state->'matched') = 'number' THEN (pp.state->>'matched')::NUMERIC::INT END,
    CASE WHEN jsonb_typeof(pp.state->'incorrect') = 'number' THEN (pp.state->>'incorrect')::NUMERIC::INT
         WHEN jsonb_typeof(pp.state->'wrongAttempts') = 'number' THEN (pp.state->>'wrongAttempts')::NUMERIC::INT END,
    CASE WHEN jsonb_typeof(pp.state->'totalCards') = 'number' THEN (pp.state->>'totalCards')::NUMERIC::INT
         WHEN jsonb_typeof(pp.state->'total') = 'number' THEN (pp.state->>'total')::NUMERIC::INT END,
    COALESCE(pp.state, '{}'::JSONB),
    pp.updated_at,
    s.started_at,
    now()
  FROM participant_progress pp
  JOIN session_participants sp ON sp.id = pp.participant_id AND NOT sp.is_host
  LEFT JOIN profiles pr ON pr.id = sp.user_id
  LEFT JOIN acts a ON a.idx = pp.activity_index
  LEFT JOIN content_sets cs
    ON cs.id = COALESCE(a.content_set_id, CASE WHEN s.lesson_id IS NULL THEN s.set_id END)
  WHERE pp.session_id = s.id
    AND (p_participant_id IS NULL OR pp.participant_id = p_participant_id)
    AND (p_activity_index IS NULL OR pp.activity_index = p_activity_index)
  ON CONFLICT (session_id, participant_id, activity_index) DO UPDATE SET
    participant_name = EXCLUDED.participant_name,
    student_id       = COALESCE(EXCLUDED.student_id, r.student_id),
    score            = EXCLUDED.score,
    correct          = EXCLUDED.correct,
    incorrect        = EXCLUDED.incorrect,
    total            = EXCLUDED.total,
    answers          = EXCLUDED.answers,
    answered_at      = EXCLUDED.answered_at,
    recorded_at      = now();

  GET DIAGNOSTICS n_rows = ROW_COUNT;
  RETURN n_rows;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.save_live_lesson_results(UUID, UUID, INT) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.save_live_lesson_results(UUID, UUID, INT) FROM anon, authenticated;

-- ── At once: every saved activity result ─────────────────────────────────────

CREATE OR REPLACE FUNCTION public.participant_progress_save_result()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Never block the student's own save: a failure here only loses the copy
  -- (the delete trigger tries again at the end).
  BEGIN
    PERFORM public.save_live_lesson_results(NEW.session_id, NEW.participant_id, NEW.activity_index);
  EXCEPTION WHEN OTHERS THEN
    RAISE WARNING 'save_live_lesson_results(%, %, %) failed: %',
      NEW.session_id, NEW.participant_id, NEW.activity_index, SQLERRM;
  END;
  RETURN NULL;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.participant_progress_save_result() FROM PUBLIC;

DROP TRIGGER IF EXISTS participant_progress_save_result ON participant_progress;
CREATE TRIGGER participant_progress_save_result
  AFTER INSERT OR UPDATE ON participant_progress
  FOR EACH ROW EXECUTE FUNCTION public.participant_progress_save_result();

-- ── Safety net: once more before a session is deleted ───────────────────────

CREATE OR REPLACE FUNCTION public.sessions_save_results_before_delete()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Never block a session's deletion: a failure here only loses the copy.
  BEGIN
    PERFORM public.save_live_lesson_results(OLD.id);
  EXCEPTION WHEN OTHERS THEN
    RAISE WARNING 'save_live_lesson_results(%) failed: %', OLD.id, SQLERRM;
  END;
  RETURN OLD;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.sessions_save_results_before_delete() FROM PUBLIC;

DROP TRIGGER IF EXISTS sessions_save_results_before_delete ON sessions;
CREATE TRIGGER sessions_save_results_before_delete
  BEFORE DELETE ON sessions
  FOR EACH ROW EXECUTE FUNCTION public.sessions_save_results_before_delete();
