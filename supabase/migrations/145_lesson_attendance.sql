-- 145_lesson_attendance.sql
-- Who was invited to a live lesson (owner, 2026-12-25). session_invites goes
-- away with the session; this stays, so a student who was invited but missed
-- the lesson still gets its homework and sees the lesson as missed (with its
-- words and the prepared Lesson Board in «Матеріали уроку»).
-- No FK to sessions on purpose: live sessions are deleted, this stays.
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
