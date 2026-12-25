-- 144_lesson_homework.sql
-- Homework belongs to its lesson (owner, 2026-12-25): every lesson can have
-- one homework — a short lesson of its own (only exercises a student can do
-- alone) linked to it with lessons.homework_for. After a live lesson every
-- signed-in student who was there gets that homework automatically
-- (homework.auto = true, one per student and homework lesson; created by
-- server code). No due date; staff can still remove it. Manual assigning is
-- gone from the app. Run after 143. Safe to re-run.

ALTER TABLE public.lessons
  ADD COLUMN IF NOT EXISTS homework_for UUID REFERENCES public.lessons(id) ON DELETE CASCADE;
-- One homework per lesson; a lesson can't be its own homework.
CREATE UNIQUE INDEX IF NOT EXISTS lessons_one_homework_per_lesson
  ON public.lessons (homework_for) WHERE homework_for IS NOT NULL;
DO $$ BEGIN
  ALTER TABLE public.lessons ADD CONSTRAINT lessons_homework_not_self CHECK (homework_for IS NULL OR homework_for <> id);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

ALTER TABLE public.homework
  ADD COLUMN IF NOT EXISTS auto BOOLEAN NOT NULL DEFAULT false;
-- Given automatically at most once per student (a removed one stays removed).
CREATE UNIQUE INDEX IF NOT EXISTS homework_auto_once
  ON public.homework (lesson_id, student_id) WHERE auto AND student_id IS NOT NULL;

SELECT public.regrant_lessons_columns();
