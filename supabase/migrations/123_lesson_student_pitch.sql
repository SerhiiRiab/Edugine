-- 123: a lesson's short pitch for students — 1–2 sentences on what happens
-- in the lesson and what you can do after it, shown in the lesson sheet on
-- the student's map. By language code like the vocabulary's translations
-- (111): { "uk": "…" } now, more languages later without a migration.
-- The description stays as it is (Google, teachers, lesson pages).
-- Safe to re-run.

ALTER TABLE lessons
  ADD COLUMN IF NOT EXISTS student_pitch JSONB NOT NULL DEFAULT '{}'::jsonb;

ALTER TABLE lessons DROP CONSTRAINT IF EXISTS lessons_student_pitch_check;
ALTER TABLE lessons ADD CONSTRAINT lessons_student_pitch_check
  CHECK (jsonb_typeof(student_pitch) = 'object' AND length(student_pitch::text) <= 4000);

-- 103: lessons' columns are granted one by one; a new column needs this.
SELECT regrant_lessons_columns();
