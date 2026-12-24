-- ============================================================
-- Edugine — Homework (stage 5а / 5б; user stories У7 / В8)
-- Run manually in Supabase SQL Editor, after 136. Safe to re-run.
-- ============================================================
-- A tutor (or a coordinator / admin) assigns a lesson as homework to one
-- student or to a group, with an optional due date and note. Each student
-- does it alone in the self-paced player (a session with student_id and
-- homework_id); afterwards they see their score and the correct answers.
-- When they finish, one row per activity goes into live_lesson_results
-- (homework_id set), so «Мої уроки» and the map (stage 8) pick it up.
-- homework: service role only (server code checks roles).

CREATE TABLE IF NOT EXISTS public.homework (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  lesson_id     UUID NOT NULL REFERENCES public.lessons(id) ON DELETE CASCADE,
  created_by    UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  student_id    UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
  group_id      UUID REFERENCES public.student_groups(id) ON DELETE CASCADE,
  note          TEXT CHECK (note IS NULL OR length(note) <= 500),
  due_at        TIMESTAMPTZ,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  cancelled_at  TIMESTAMPTZ,
  CHECK ((student_id IS NULL) <> (group_id IS NULL))
);
CREATE INDEX IF NOT EXISTS homework_student_idx ON public.homework (student_id, created_at DESC) WHERE student_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS homework_group_idx ON public.homework (group_id, created_at DESC) WHERE group_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS homework_creator_idx ON public.homework (created_by, created_at DESC);
ALTER TABLE public.homework ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.homework FROM anon, authenticated;

-- The student's own run of a homework (one per student and homework).
ALTER TABLE public.sessions
  ADD COLUMN IF NOT EXISTS homework_id UUID REFERENCES public.homework(id) ON DELETE SET NULL;
CREATE UNIQUE INDEX IF NOT EXISTS sessions_one_per_homework_student
  ON public.sessions (homework_id, student_id) WHERE homework_id IS NOT NULL;

-- Marks results that came from homework (kept out of the tutor's «Lesson history»).
ALTER TABLE public.live_lesson_results
  ADD COLUMN IF NOT EXISTS homework_id UUID;
