-- ============================================================
-- Edugine — Optional lesson cover image + activity scene image
-- Run manually in Supabase SQL Editor BEFORE deploying the code that reads
-- these columns: PostgREST rejects a select naming an unknown column.
-- ============================================================
-- Both columns are nullable and have no default, so every existing lesson and
-- activity keeps its current look. scene_image_url sits on content_sets next
-- to the scenario (content_sets.description) so it persists from every entry
-- point and works in standalone sessions.

ALTER TABLE lessons      ADD COLUMN IF NOT EXISTS cover_image_url TEXT NULL;
ALTER TABLE content_sets ADD COLUMN IF NOT EXISTS scene_image_url TEXT NULL;

-- Separate from lesson-board-images, which lets anon upload to any path (059).
-- JPEG is allowed because some browsers can't encode WebP from a canvas.
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('lesson-images', 'lesson-images', true, 5242880,
        ARRAY['image/webp', 'image/jpeg'])
ON CONFLICT (id) DO NOTHING;

-- Tutors upload only into their own folder: {user_id}/{uuid}.webp
-- No SELECT policy: public URLs work without one, and its absence prevents
-- listing the bucket. No UPDATE/DELETE: files are immutable, because a
-- duplicated lesson or activity shares its source's URL.
CREATE POLICY "Tutors upload own lesson images"
ON storage.objects FOR INSERT TO authenticated
WITH CHECK (
  bucket_id = 'lesson-images'
  AND (storage.foldername(name))[1] = (SELECT auth.uid())::text
);
