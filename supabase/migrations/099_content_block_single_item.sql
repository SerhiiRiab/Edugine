-- 099: a Reading / Video block (content_block) holds exactly one item.
-- Some sets hold two: an empty preset in front of the real item (so lessons
-- showed an empty video), or the same video saved twice. Cause: an autosave
-- race in the block editor, fixed in the same PR.
-- Keep, per set, the lowest-position item that has content (else the lowest
-- position) and delete the others — the rule the code now uses everywhere
-- (primaryContentBlockItem in lib/mechanics/content-block/display-type.ts).
-- Safe to re-run: sets that already hold one item are not touched.

WITH items AS (
  SELECT
    ci.id,
    ci.set_id,
    row_number() OVER (
      PARTITION BY ci.set_id
      ORDER BY
        (
          coalesce(btrim(ci.data->>'text'), '') <> ''
          OR coalesce(btrim(ci.data->>'videoUrl'), '') <> ''
          OR jsonb_array_length(CASE WHEN jsonb_typeof(ci.data->'images') = 'array' THEN ci.data->'images' ELSE '[]'::jsonb END) > 0
          OR jsonb_array_length(CASE WHEN jsonb_typeof(ci.data->'discussionQuestions') = 'array' THEN ci.data->'discussionQuestions' ELSE '[]'::jsonb END) > 0
          OR jsonb_array_length(CASE WHEN jsonb_typeof(ci.data->'trueFalseCards') = 'array' THEN ci.data->'trueFalseCards' ELSE '[]'::jsonb END) > 0
          OR jsonb_array_length(CASE WHEN jsonb_typeof(ci.data->'grammarTable'->'rows') = 'array' THEN ci.data->'grammarTable'->'rows' ELSE '[]'::jsonb END) > 0
          OR jsonb_array_length(CASE WHEN jsonb_typeof(ci.data->'vocabCards'->'cards') = 'array' THEN ci.data->'vocabCards'->'cards' ELSE '[]'::jsonb END) > 0
        ) DESC,
        ci.position,
        ci.id
    ) AS n
  FROM content_items ci
  JOIN content_sets cs ON cs.id = ci.set_id
  WHERE cs.mechanic_id = 'content_block'
)
DELETE FROM content_items
WHERE id IN (SELECT id FROM items WHERE n > 1);
