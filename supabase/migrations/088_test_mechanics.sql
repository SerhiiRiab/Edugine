-- 088_test_mechanics.sql
-- Two exercise types for the competency-map test (student tests only for now;
-- in a live lesson they show a "student tests only" notice):
--   sentence_builder — build a sentence from word tiles (some tiles are extra)
--   find_the_mistake — tap the wrong word (same data as correct_the_mistake)
-- The app hides them from tutors' activity pickers; coordinators and admins
-- see them. Safe to re-run.

INSERT INTO mechanics (id, name, description, supported_modes, skill_category, skill_categories)
VALUES
  ('sentence_builder', 'Sentence Builder',
   'Build the sentence from word tiles — some tiles are extra. Student tests only.',
   ARRAY['individual'], 'knowledge-check', ARRAY['knowledge-check']),
  ('find_the_mistake', 'Find the Mistake',
   'Tap the word with the mistake. Student tests only.',
   ARRAY['individual'], 'knowledge-check', ARRAY['knowledge-check'])
ON CONFLICT (id) DO NOTHING;
