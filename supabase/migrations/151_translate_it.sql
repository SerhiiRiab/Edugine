-- 151_translate_it.sql
-- Translate It (plan stage 12б): students see a sentence in their own
-- language (content_items.data.source = { "uk": "…" }, more languages later
-- without a migration) and build it in English from word tiles, or type it.
-- Live lessons (individual), homework and tests. Safe to re-run.

INSERT INTO mechanics (id, name, description, supported_modes, skill_category, skill_categories)
VALUES
  ('translate_it', 'Translate It',
   'Students see a sentence in their own language and build it in English from word tiles — or type it.',
   ARRAY['individual'], 'knowledge-check', ARRAY['knowledge-check'])
ON CONFLICT (id) DO NOTHING;
