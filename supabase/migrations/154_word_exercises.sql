-- 154_word_exercises.sql
-- Three exercises in place of the plan's 12д games (owner, 2026-12-26):
-- Odd One Out (find the word that doesn't belong, then say why), Word
-- Formation (write the right form of a base word) and Rephrase (key word
-- transformation). Live lessons (individual), homework and tests.
-- Safe to re-run.

INSERT INTO mechanics (id, name, description, supported_modes, skill_category, skill_categories)
VALUES
  ('odd_one_out', 'Odd One Out',
   '3–6 words: students find the one that doesn''t belong — then say why.',
   ARRAY['individual'], 'knowledge-check', ARRAY['knowledge-check']),
  ('word_formation', 'Word Formation',
   'A sentence with a gap and a base word in capitals: students write the right form of the word.',
   ARRAY['individual'], 'knowledge-check', ARRAY['knowledge-check']),
  ('rephrase', 'Rephrase',
   'Key word transformation: students complete the second sentence so it means the same as the first, using the key word.',
   ARRAY['individual'], 'knowledge-check', ARRAY['knowledge-check'])
ON CONFLICT (id) DO NOTHING;
