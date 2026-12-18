-- 112: «Мій словник» — a student's own word list (stage 9a).
--
-- The list belongs to the student (owner's decision, 2026-12-18): they add
-- words from a lesson's vocabulary (the «＋ У мій словник» button in the
-- live lesson) or their own, mark «знаю», delete. Tutors don't edit it
-- (later, 9c, they may only suggest words).
--
-- A row: word, meaning (simple English; may be empty for the student's own
-- words), example, translations by language code ({"uk": "…"}, like
-- lessons.vocabulary in 111), known, the lesson it came from. One row per
-- word per student (case ignored).
--
-- RLS: the student reads and writes only their own rows; the server actions
-- (src/lib/actions/my-words.ts) check the rest. Idempotent: safe to re-run.

CREATE TABLE IF NOT EXISTS student_words (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id   UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  word         TEXT NOT NULL CHECK (char_length(word) BETWEEN 1 AND 80),
  meaning      TEXT NOT NULL DEFAULT '' CHECK (char_length(meaning) <= 200),
  example      TEXT NOT NULL DEFAULT '' CHECK (char_length(example) <= 300),
  translations JSONB NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(translations) = 'object'),
  known        BOOLEAN NOT NULL DEFAULT false,
  lesson_id    UUID REFERENCES lessons(id) ON DELETE SET NULL,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS student_words_one_per_word
  ON student_words (student_id, lower(word));
CREATE INDEX IF NOT EXISTS student_words_student_created
  ON student_words (student_id, created_at DESC);

ALTER TABLE student_words ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "student_words_select_own" ON student_words;
CREATE POLICY "student_words_select_own" ON student_words
  FOR SELECT USING (student_id = (SELECT auth.uid()));

DROP POLICY IF EXISTS "student_words_insert_own" ON student_words;
CREATE POLICY "student_words_insert_own" ON student_words
  FOR INSERT WITH CHECK (student_id = (SELECT auth.uid()));

DROP POLICY IF EXISTS "student_words_update_own" ON student_words;
CREATE POLICY "student_words_update_own" ON student_words
  FOR UPDATE USING (student_id = (SELECT auth.uid())) WITH CHECK (student_id = (SELECT auth.uid()));

DROP POLICY IF EXISTS "student_words_delete_own" ON student_words;
CREATE POLICY "student_words_delete_own" ON student_words
  FOR DELETE USING (student_id = (SELECT auth.uid()));

GRANT SELECT, INSERT, UPDATE, DELETE ON student_words TO authenticated;
REVOKE ALL ON student_words FROM anon;
