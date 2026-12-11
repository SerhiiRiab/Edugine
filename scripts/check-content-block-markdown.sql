-- Read-only. Run in the Supabase SQL Editor.
-- Finds Content Block texts that WOULD render differently if parsed by the
-- limited Markdown reader (src/lib/mechanics/content-block/reading-text.tsx):
--   *word*, _word_, ==word==, lines starting with # / ## / ###, lines starting with >
-- Markdown is opt-in (data.textFormat = 'markdown', set when the text is saved
-- from the toolbar editor), so these texts keep their old rendering until a
-- tutor edits them. The patterns mirror the renderer's rules.

-- 1) Summary: how many texts contain each pattern
WITH t AS (
  SELECT ci.id AS item_id, cs.id AS set_id, cs.title, ci.data->>'text' AS txt
  FROM content_items ci
  JOIN content_sets cs ON cs.id = ci.set_id
  WHERE cs.mechanic_id = 'content_block'
    AND COALESCE(ci.data->>'type', 'text') = 'text'
    AND COALESCE(ci.data->>'text', '') <> ''
), f AS (
  SELECT *,
    txt ~ '(?n)(^|[^*])\*[^*\s]([^*]*[^*\s])?\*($|[^*])'                  AS star_italic,       -- *word*
    txt ~ '(?n)(^|[^[:alnum:]_])_[^_\s]([^_]*[^_\s])?_($|[^[:alnum:]_])' AS underscore_italic, -- _word_
    txt ~ '(?n)==[^=\s]([^=]*[^=\s])?=='                                 AS highlight,         -- ==word==
    txt ~ '(?n)^\s{0,3}#{1,3}\s'                                         AS heading,           -- # / ## / ###
    txt ~ '(?n)^\s{0,3}>'                                                AS quote              -- > ...
  FROM t
)
SELECT count(*)                                  AS text_items_total,
       count(*) FILTER (WHERE star_italic)       AS star_italic,
       count(*) FILTER (WHERE underscore_italic) AS underscore_italic,
       count(*) FILTER (WHERE highlight)         AS highlight,
       count(*) FILTER (WHERE heading)           AS heading,
       count(*) FILTER (WHERE quote)             AS quote,
       count(*) FILTER (WHERE star_italic OR underscore_italic OR highlight OR heading OR quote) AS affected_any
FROM f;

-- 2) Details: which texts are affected (first 200 characters)
WITH t AS (
  SELECT ci.id AS item_id, cs.id AS set_id, cs.title, ci.data->>'text' AS txt
  FROM content_items ci
  JOIN content_sets cs ON cs.id = ci.set_id
  WHERE cs.mechanic_id = 'content_block'
    AND COALESCE(ci.data->>'type', 'text') = 'text'
    AND COALESCE(ci.data->>'text', '') <> ''
)
SELECT set_id, title, item_id,
  txt ~ '(?n)(^|[^*])\*[^*\s]([^*]*[^*\s])?\*($|[^*])'                  AS star_italic,
  txt ~ '(?n)(^|[^[:alnum:]_])_[^_\s]([^_]*[^_\s])?_($|[^[:alnum:]_])' AS underscore_italic,
  txt ~ '(?n)==[^=\s]([^=]*[^=\s])?=='                                 AS highlight,
  txt ~ '(?n)^\s{0,3}#{1,3}\s'                                         AS heading,
  txt ~ '(?n)^\s{0,3}>'                                                AS quote,
  left(txt, 200) AS snippet
FROM t
WHERE txt ~ '(?n)(^|[^*])\*[^*\s]([^*]*[^*\s])?\*($|[^*])'
   OR txt ~ '(?n)(^|[^[:alnum:]_])_[^_\s]([^_]*[^_\s])?_($|[^[:alnum:]_])'
   OR txt ~ '(?n)==[^=\s]([^=]*[^=\s])?=='
   OR txt ~ '(?n)^\s{0,3}#{1,3}\s'
   OR txt ~ '(?n)^\s{0,3}>'
ORDER BY title;
