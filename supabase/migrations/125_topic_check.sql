-- ============================================================
-- Edugine — «Перевірити» on the star map: a mini-test on one topic (125)
-- Run manually in Supabase SQL Editor, after 124. Safe to re-run.
-- ============================================================
-- 1. sessions.focus_cluster: a self-paced session on the Topic Check lesson
--    for one topic (3–5 set D items). NULL for every other session.
-- 2. map_settings.topic_check_lesson: which lesson holds set D
--    («My English Map: Topic Check», imported 2026-12-19).
-- 3. That lesson becomes a student test without a link (self_serve, no
--    slug): edits go through the append-only test API (120), it is left out
--    of Map coverage, and it is listed nowhere (/student and /school list
--    only tests with a slug). Students reach it only through the button.

ALTER TABLE sessions
  ADD COLUMN IF NOT EXISTS focus_cluster TEXT REFERENCES map_clusters(code);

INSERT INTO map_settings (key, value, note) VALUES
  ('topic_check_lesson', '"6fb37f29-00f0-454b-9679-f3833d0c1e98"',
   'The lesson with set D for the star map''s «Перевірити» (a mini-test on one topic)')
ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, note = EXCLUDED.note;

UPDATE lessons SET self_serve = true, slug = NULL
WHERE id = '6fb37f29-00f0-454b-9679-f3833d0c1e98';
