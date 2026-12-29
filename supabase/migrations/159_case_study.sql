-- 159_case_study.sql
-- Case Study: a work situation the class solves in stages. Items: one case
-- (title, situation, facts, the students' role) and 2–6 stages (task, useful
-- phrases, a tip for the teacher). The teacher opens the stages one by one;
-- students write notes per stage, the teacher can show one to the class.
-- Live state lives in shared_activity_state. Not scored. Safe to re-run.

INSERT INTO mechanics (id, name, description, supported_modes, skill_category, skill_categories)
VALUES
  ('case_study', 'Case Study',
   'A real work situation the class solves in stages: read the case, then the teacher opens each stage (problem, options, decision, presentation); students note their ideas with useful phrases.',
   ARRAY['shared'], 'discussion-speaking', ARRAY['discussion-speaking'])
ON CONFLICT (id) DO NOTHING;
