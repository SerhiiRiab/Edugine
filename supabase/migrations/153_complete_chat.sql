-- 153_complete_chat.sql
-- Complete the Chat (plan stage 12г): a short messenger chat; students give
-- the next reply — pick it from options or write it. Live lessons
-- (individual), homework and tests. Safe to re-run.

INSERT INTO mechanics (id, name, description, supported_modes, skill_category, skill_categories)
VALUES
  ('complete_chat', 'Complete the Chat',
   'A short messenger chat: students give the next reply — pick it from options or write it.',
   ARRAY['individual'], 'knowledge-check', ARRAY['knowledge-check'])
ON CONFLICT (id) DO NOTHING;
