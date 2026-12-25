-- 143_use_the_word.sql
-- Use the Word: a word or phrase + a speaking task; students answer aloud
-- and press «Done». Individual, not scored. Split off from Word Cards
-- (owner, 2026-12-25: Word Cards stay flashcards for learning words). Run
-- after 142. Safe to re-run.

INSERT INTO mechanics (id, name, description, supported_modes, skill_category, skill_categories)
VALUES
  ('use_the_word', 'Use the Word',
   'A word or phrase with a speaking task: students answer aloud using it, then move on.',
   ARRAY['individual'], 'discussion-speaking', ARRAY['discussion-speaking'])
ON CONFLICT (id) DO NOTHING;
