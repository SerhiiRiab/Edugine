-- 140_listen_choose.sql
-- Listen & Choose (plan stage 12a): students hear a short phrase and pick
-- what they heard (or what it means, or the right reply). Live lessons
-- (individual), homework and tests. Recordings: lesson-audio (138). Run after
-- 139. Safe to re-run.

INSERT INTO mechanics (id, name, description, supported_modes, skill_category, skill_categories)
VALUES
  ('listen_choose', 'Listen & Choose',
   'Students hear a short phrase and pick what they heard — or what it means, or the right reply.',
   ARRAY['individual'], 'knowledge-check', ARRAY['knowledge-check'])
ON CONFLICT (id) DO NOTHING;
