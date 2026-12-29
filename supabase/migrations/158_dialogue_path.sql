-- 158_dialogue_path.sql
-- Dialogue Path: a conversation the student steers. Items are steps (the
-- other person speaks, 2–4 replies marked best / ok / poor, optional
-- reaction, tip and jump to a later step) and endings (good / ok / poor).
-- The mood (best +20, ok +5, poor −20 from 50) picks the ending when the
-- steps run out. Live lessons, individual mode. Safe to re-run.

INSERT INTO mechanics (id, name, description, supported_modes, skill_category, skill_categories)
VALUES
  ('dialogue_path', 'Dialogue Path',
   'A conversation the student steers: pick a reply at each step, see the reaction; the replies change the route and the ending.',
   ARRAY['individual'], 'knowledge-check', ARRAY['knowledge-check'])
ON CONFLICT (id) DO NOTHING;
