-- 141_listen_match.sql
-- Listen & Match (plan stage 12a): students play several short recordings
-- and match each one with its word or phrase. Live lessons (individual),
-- homework and tests. Recordings: lesson-audio (138). Run after 140. Safe to
-- re-run.

INSERT INTO mechanics (id, name, description, supported_modes, skill_category, skill_categories)
VALUES
  ('listen_match', 'Listen & Match',
   'Students play several short recordings and match each one with its word or phrase.',
   ARRAY['individual'], 'knowledge-check', ARRAY['knowledge-check'])
ON CONFLICT (id) DO NOTHING;
