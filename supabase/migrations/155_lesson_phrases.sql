-- 155_lesson_phrases.sql
-- Useful phrases next to the lesson words (owner, 2026-12-26). A phrase is a
-- vocabulary entry with "kind": "phrase" in lessons.vocabulary (no new column
-- there); a lesson may now hold 40 words + 20 phrases, so the size check goes
-- from 40 to 60. student_words gets `kind` too, for My Vocabulary's
-- «Слова / Фрази» filter. Safe to re-run.

ALTER TABLE lessons DROP CONSTRAINT IF EXISTS lessons_vocabulary_shape;
ALTER TABLE lessons ADD CONSTRAINT lessons_vocabulary_shape
  CHECK (jsonb_typeof(vocabulary) = 'array' AND jsonb_array_length(vocabulary) <= 60);

ALTER TABLE student_words ADD COLUMN IF NOT EXISTS kind TEXT;
ALTER TABLE student_words DROP CONSTRAINT IF EXISTS student_words_kind_check;
ALTER TABLE student_words ADD CONSTRAINT student_words_kind_check
  CHECK (kind IS NULL OR kind = 'phrase');
