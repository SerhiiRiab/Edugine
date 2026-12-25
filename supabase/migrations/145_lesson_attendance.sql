-- 145_lesson_attendance.sql
-- Who was invited to a live lesson that happened (owner, 2026-12-25).
-- session_invites goes away with the session; when a live session is
-- deleted (the lesson ended, or the host's old sessions are cleaned up), its
-- invites are copied here — only if the lesson happened, i.e. someone has a
-- result in it. A student invited but with no result of their own missed it:
-- they still get its homework and see its words and the prepared Lesson
-- Board in «Матеріали уроку». No FK to sessions on purpose.
-- Service role only (no policies). Run after 144. Safe to re-run.

CREATE TABLE IF NOT EXISTS public.session_attendance (
  session_id UUID NOT NULL,
  student_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  lesson_id  UUID REFERENCES public.lessons(id) ON DELETE CASCADE,
  host_id    UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  invited_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (session_id, student_id)
);
CREATE INDEX IF NOT EXISTS session_attendance_student_idx ON public.session_attendance (student_id, invited_at DESC);
ALTER TABLE public.session_attendance ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.session_attendance FROM anon, authenticated;

-- Runs after sessions_save_results_before_delete (BEFORE triggers fire in
-- name order: "save" < "store"), so the last results are already saved.
CREATE OR REPLACE FUNCTION public.sessions_store_attendance_before_delete()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF OLD.student_id IS NULL AND OLD.lesson_id IS NOT NULL
     AND EXISTS (SELECT 1 FROM live_lesson_results r WHERE r.session_id = OLD.id) THEN
    INSERT INTO session_attendance (session_id, student_id, lesson_id, host_id, invited_at)
    SELECT i.session_id, i.student_id, OLD.lesson_id, OLD.host_id, i.created_at
    FROM session_invites i
    WHERE i.session_id = OLD.id
    ON CONFLICT (session_id, student_id) DO NOTHING;
  END IF;
  RETURN OLD;
EXCEPTION WHEN OTHERS THEN
  -- Never block deleting a session.
  RAISE WARNING 'sessions_store_attendance_before_delete(%) failed: %', OLD.id, SQLERRM;
  RETURN OLD;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.sessions_store_attendance_before_delete() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS sessions_store_attendance_before_delete ON public.sessions;
CREATE TRIGGER sessions_store_attendance_before_delete
  BEFORE DELETE ON public.sessions
  FOR EACH ROW EXECUTE FUNCTION public.sessions_store_attendance_before_delete();
