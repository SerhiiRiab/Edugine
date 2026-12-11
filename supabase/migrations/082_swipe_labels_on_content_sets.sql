-- ============================================================
-- Edugine — Swipe Battle labels on content_sets
-- Run manually in Supabase SQL Editor BEFORE deploying the code that reads
-- these columns: PostgREST rejects a select naming an unknown column.
-- ============================================================
-- Same pattern as scene_image_url (081): the labels live on the content set,
-- so they persist from every editor entry point (lesson or My Activities) and
-- reach standalone sessions. '' = not set → the app falls back to the legacy
-- lesson_activities.config labels, then to the defaults (Correct / Wrong).
-- NOT NULL DEFAULT '' so no row ever holds NULL. 40 chars = the editor's
-- input maxLength.

ALTER TABLE content_sets
  ADD COLUMN IF NOT EXISTS swipe_left_label  TEXT NOT NULL DEFAULT ''
    CHECK (char_length(swipe_left_label)  <= 40),
  ADD COLUMN IF NOT EXISTS swipe_right_label TEXT NOT NULL DEFAULT ''
    CHECK (char_length(swipe_right_label) <= 40);

-- ── One-time backfill ────────────────────────────────────────────────────────
-- Copy labels the editor previously saved into lesson_activities.config onto
-- the content set, only where the set has none yet. If one set is used by
-- several activities with different labels, the newest activity wins.
-- lesson_activities.config itself is left untouched.
WITH src AS (
  SELECT DISTINCT ON (la.content_set_id)
    la.content_set_id,
    LEFT(BTRIM(COALESCE(la.config->>'leftLabel',  '')), 40) AS left_label,
    LEFT(BTRIM(COALESCE(la.config->>'rightLabel', '')), 40) AS right_label
  FROM lesson_activities la
  WHERE la.mechanic_id = 'swipe_battle'
    AND (BTRIM(COALESCE(la.config->>'leftLabel',  '')) <> ''
      OR BTRIM(COALESCE(la.config->>'rightLabel', '')) <> '')
  ORDER BY la.content_set_id, la.created_at DESC
)
UPDATE content_sets cs
SET swipe_left_label  = src.left_label,
    swipe_right_label = src.right_label
FROM src
WHERE cs.id = src.content_set_id
  AND cs.swipe_left_label  = ''
  AND cs.swipe_right_label = '';
