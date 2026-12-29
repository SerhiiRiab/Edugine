-- 160: word training in «My Vocabulary» (stage 9b).
--
-- Spaced repetition on the student's own words (112): a word is reviewed
-- 1, 3, 7, 14 and 30 days after the previous right answer. A wrong answer
-- starts it again from day 1. After the 30-day review is right the word is
-- marked «знаю». The student sees «на сьогодні N слів».
--
-- review_step  how many reviews in a row were right (0–5)
-- due_at       when the word is next due; new and existing words are due now
-- reviewed_at  the last review
-- reviews      reviews in total;  lapses  wrong answers in total
--
-- The server action (src/lib/actions/word-training.ts) writes these with the
-- student's own client, so the 112 policies (own rows only) cover them.
-- Idempotent: safe to re-run.

ALTER TABLE student_words ADD COLUMN IF NOT EXISTS review_step SMALLINT NOT NULL DEFAULT 0
  CHECK (review_step BETWEEN 0 AND 5);
ALTER TABLE student_words ADD COLUMN IF NOT EXISTS due_at TIMESTAMPTZ NOT NULL DEFAULT now();
ALTER TABLE student_words ADD COLUMN IF NOT EXISTS reviewed_at TIMESTAMPTZ;
ALTER TABLE student_words ADD COLUMN IF NOT EXISTS reviews INTEGER NOT NULL DEFAULT 0 CHECK (reviews >= 0);
ALTER TABLE student_words ADD COLUMN IF NOT EXISTS lapses INTEGER NOT NULL DEFAULT 0 CHECK (lapses >= 0);

-- «на сьогодні»: words still being learned, oldest due first.
CREATE INDEX IF NOT EXISTS student_words_due
  ON student_words (student_id, due_at) WHERE NOT known;
