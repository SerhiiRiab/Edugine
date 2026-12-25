-- 139_listen_quiz.sql
-- Listening Quiz (plan stage 12a): students hear a recording (a dialogue,
-- an announcement) and answer questions about it. Live lessons
-- (individual), homework and tests. Recordings use the lesson-audio bucket
-- from 138. Safe to re-run.

INSERT INTO mechanics (id, name, description, supported_modes, skill_category, skill_categories)
VALUES
  ('listen_quiz', 'Listening Quiz',
   'Students listen to a short dialogue or announcement and answer questions about it.',
   ARRAY['individual'], 'knowledge-check', ARRAY['knowledge-check'])
ON CONFLICT (id) DO NOTHING;
