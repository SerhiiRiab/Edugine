-- ============================================================
-- Edugine — Where the lesson's words appear in the live lesson
-- Run manually in Supabase SQL Editor, after 111. Safe to re-run.
-- ============================================================
-- The live lesson shows the lesson's words (111) as their own step after
-- activity N — by default after the first one, the warm-up (owner's choice,
-- 2026-12-18): warm-up → lesson words → the rest. 0 = don't show them
-- automatically (the host's «Vocabulary» button still works). Set in the
-- lesson editor next to the words.

ALTER TABLE public.lessons
  ADD COLUMN IF NOT EXISTS vocabulary_after SMALLINT NOT NULL DEFAULT 1;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'lessons_vocabulary_after_check') THEN
    ALTER TABLE public.lessons
      ADD CONSTRAINT lessons_vocabulary_after_check CHECK (vocabulary_after BETWEEN 0 AND 100);
  END IF;
END $$;

-- New lessons column → readable / writable by the browser again (103).
SELECT public.regrant_lessons_columns();
