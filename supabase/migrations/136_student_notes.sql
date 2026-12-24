-- ============================================================
-- Edugine — Staff notes on a student (user story В9)
-- Run manually in Supabase SQL Editor, after 135. Safe to re-run.
-- ============================================================
-- Short notes the student's tutors and the school keep on the student's
-- card (what was covered, what to watch, how they like to learn). They stay
-- with the student when the tutor changes. The student never sees them.
-- Service role only: server code checks who may read / write.

CREATE TABLE IF NOT EXISTS public.student_notes (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id  UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  author_id   UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  body        TEXT NOT NULL CHECK (length(body) BETWEEN 1 AND 2000),
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at  TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS student_notes_student_idx ON public.student_notes (student_id, created_at DESC);
ALTER TABLE public.student_notes ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.student_notes FROM anon, authenticated;
