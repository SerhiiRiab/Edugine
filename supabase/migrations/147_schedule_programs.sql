-- 147_schedule_programs.sql
-- Schedule, stage 2 (owner, 2026-12-25). A coordinator gives a group or a
-- student a school program; the teacher sees its next lesson by the
-- timetable lesson. A lesson counts as done once it happened (students have
-- results), so a lesson that didn't happen stays next. The teacher may skip
-- a program lesson.
--   schedule_programs — the program of a group / student (one each).
--   program_skips     — program lessons the teacher skipped for them.
-- Service role only (no policies). Run after 146. Safe to re-run.

CREATE TABLE IF NOT EXISTS public.schedule_programs (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  group_id    UUID REFERENCES public.student_groups(id) ON DELETE CASCADE,
  student_id  UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
  program_id  UUID NOT NULL REFERENCES public.programs(id) ON DELETE CASCADE,
  assigned_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  assigned_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT schedule_programs_one_target CHECK ((group_id IS NULL) <> (student_id IS NULL))
);
CREATE UNIQUE INDEX IF NOT EXISTS schedule_programs_group_once   ON public.schedule_programs (group_id)   WHERE group_id IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS schedule_programs_student_once ON public.schedule_programs (student_id) WHERE student_id IS NOT NULL;
ALTER TABLE public.schedule_programs ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.schedule_programs FROM anon, authenticated;

CREATE TABLE IF NOT EXISTS public.program_skips (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  group_id   UUID REFERENCES public.student_groups(id) ON DELETE CASCADE,
  student_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
  program_id UUID NOT NULL REFERENCES public.programs(id) ON DELETE CASCADE,
  lesson_id  UUID NOT NULL REFERENCES public.lessons(id) ON DELETE CASCADE,
  skipped_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  skipped_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT program_skips_one_target CHECK ((group_id IS NULL) <> (student_id IS NULL))
);
CREATE UNIQUE INDEX IF NOT EXISTS program_skips_once
  ON public.program_skips (COALESCE(group_id, student_id), program_id, lesson_id);
ALTER TABLE public.program_skips ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.program_skips FROM anon, authenticated;
