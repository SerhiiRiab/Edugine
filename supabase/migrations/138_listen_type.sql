-- 138_listen_type.sql
-- Listen & Type (plan stage 12a): students hear a phrase and type it, or
-- build it from word tiles. Live lessons (individual), homework and tests.
-- Plus the public bucket for the recordings. Safe to re-run.

INSERT INTO mechanics (id, name, description, supported_modes, skill_category, skill_categories)
VALUES
  ('listen_type', 'Listen & Type',
   'Students listen to a phrase and type it — or build it from word tiles.',
   ARRAY['individual'], 'knowledge-check', ARRAY['knowledge-check'])
ON CONFLICT (id) DO NOTHING;

-- Recordings: {owner uuid}/{file uuid}.mp3 | .m4a, at most 3 MB. Public, so
-- players fetch them by URL; no SELECT policy (the bucket can't be listed),
-- no UPDATE / DELETE (files are never overwritten: copies of a lesson share
-- them). The API (admin key) writes with the service role.
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('lesson-audio', 'lesson-audio', true, 3145728,
        ARRAY['audio/mpeg', 'audio/mp4', 'audio/x-m4a'])
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "Tutors upload own lesson audio" ON storage.objects;
CREATE POLICY "Tutors upload own lesson audio"
ON storage.objects FOR INSERT TO authenticated
WITH CHECK (
  bucket_id = 'lesson-audio'
  AND (storage.foldername(name))[1] = (SELECT auth.uid())::text
);
