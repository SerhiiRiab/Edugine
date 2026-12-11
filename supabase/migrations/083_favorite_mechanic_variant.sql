-- ============================================================
-- Edugine — per-type favourites for Content Block (Reading / Video)
-- Run manually in Supabase SQL Editor BEFORE deploying the code that reads
-- this column: PostgREST rejects a select naming an unknown column.
-- ============================================================
-- Content Block stays one mechanic in the DB; the UI shows it as two types,
-- Reading and Video, each with its own star. mechanic_id keeps its FK to
-- mechanics(id), so the type goes in a separate column.
-- variant: '' for every other mechanic, 'reading' | 'video' for content_block.
-- NOT NULL DEFAULT '' so no row ever holds NULL.
--
-- Check the primary key name first (read-only):
--   SELECT conname, pg_get_constraintdef(oid)
--   FROM pg_constraint
--   WHERE conrelid = 'public.tutor_favorite_mechanics'::regclass AND contype = 'p';
-- Expected: tutor_favorite_mechanics_pkey | PRIMARY KEY (tutor_id, mechanic_id)

ALTER TABLE tutor_favorite_mechanics
  ADD COLUMN IF NOT EXISTS variant TEXT NOT NULL DEFAULT ''
    CHECK (variant IN ('', 'reading', 'video'));

ALTER TABLE tutor_favorite_mechanics DROP CONSTRAINT IF EXISTS tutor_favorite_mechanics_pkey;
ALTER TABLE tutor_favorite_mechanics ADD PRIMARY KEY (tutor_id, mechanic_id, variant);

-- Existing Content Block favourites become Reading.
UPDATE tutor_favorite_mechanics
SET variant = 'reading'
WHERE mechanic_id = 'content_block' AND variant = '';

-- RLS policy (tutor_favorite_mechanics_owner_all) is unchanged.
