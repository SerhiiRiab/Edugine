-- Competency-map codes on lessons (owner's rule: every lesson carries them).
-- A separate field, not lessons.tags: tags are shown on public pages, cards
-- and previews; map codes are only for the lesson editor and the map
-- ("skill → lessons"). Codes as in map_clusters / map_nodes: 'G11', 'G11.3'.
-- Hidden in the UI only — readable like the rest of a visible lesson row.

ALTER TABLE lessons
  ADD COLUMN IF NOT EXISTS map_codes TEXT[] NOT NULL DEFAULT '{}';

CREATE INDEX IF NOT EXISTS lessons_map_codes_idx ON lessons USING GIN (map_codes);

-- Move codes already typed into Tags as 'karta:g11.3' (the short-lived rule
-- of 2026-12-14) into map_codes, upper-cased, and take them out of tags.
-- Only codes that exist on the map are moved; unknown karta: tags stay put.
UPDATE lessons l
SET map_codes = (
      SELECT COALESCE(array_agg(DISTINCT c ORDER BY c), '{}')
      FROM (
        SELECT unnest(l.map_codes) AS c
        UNION
        SELECT upper(substr(t, 7))
        FROM unnest(l.tags) AS t
        WHERE t ILIKE 'karta:%'
          AND upper(substr(t, 7)) IN (SELECT code FROM map_clusters UNION SELECT code FROM map_nodes)
      ) s
    ),
    tags = ARRAY(
      SELECT t FROM unnest(l.tags) WITH ORDINALITY AS u(t, i)
      WHERE NOT (t ILIKE 'karta:%'
        AND upper(substr(t, 7)) IN (SELECT code FROM map_clusters UNION SELECT code FROM map_nodes))
      ORDER BY i
    )
WHERE EXISTS (SELECT 1 FROM unnest(l.tags) AS t WHERE t ILIKE 'karta:%');
