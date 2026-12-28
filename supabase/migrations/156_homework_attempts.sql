-- 156: homework attempts (owner, 2026-12-28: «пройти спочатку»).
-- A student may do a finished homework again: all of it or only the
-- activities with mistakes. Each run is its own session, numbered by
-- homework_attempt (1 = the first). The first attempt stays the result
-- the teacher sees; later ones are shown next to it. A later attempt moves
-- the map only when it is done on another Kyiv day than the one the
-- answers were shown (decided in the app, finishHomework).
-- Safe to re-run.

ALTER TABLE public.sessions
  ADD COLUMN IF NOT EXISTS homework_attempt SMALLINT NOT NULL DEFAULT 1;

-- Was: one session per student and homework (137).
DROP INDEX IF EXISTS public.sessions_one_per_homework_student;

CREATE UNIQUE INDEX IF NOT EXISTS sessions_one_per_homework_attempt
  ON public.sessions (homework_id, student_id, homework_attempt)
  WHERE homework_id IS NOT NULL;

-- At most one attempt open at a time.
CREATE UNIQUE INDEX IF NOT EXISTS sessions_one_open_homework_attempt
  ON public.sessions (homework_id, student_id)
  WHERE homework_id IS NOT NULL AND status <> 'finished';
