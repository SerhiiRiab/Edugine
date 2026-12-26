-- 152_label_it.sql
-- Label It (plan stage 12в): one picture with numbered points; students name
-- each point — pick the word from a bank or type it. Pictures go to the
-- existing lesson-images bucket (content_items.data.image_url on a
-- picture's first point). Live lessons (individual), homework and tests.
-- Safe to re-run.

INSERT INTO mechanics (id, name, description, supported_modes, skill_category, skill_categories)
VALUES
  ('label_it', 'Label It',
   'One picture with numbered points: students name each point — pick the word from a bank or type it.',
   ARRAY['individual'], 'knowledge-check', ARRAY['knowledge-check'])
ON CONFLICT (id) DO NOTHING;
