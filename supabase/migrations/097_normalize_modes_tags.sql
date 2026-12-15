-- 097: data clean-up for the public lesson pages (safe to re-run).
--
-- 1. lesson_activities.mode: old rows can hold a mode the mechanic can't run
--    in (e.g. a Roleplay Quest stored as 'individual'). Sessions already run
--    such activities in their only mode; this makes the stored value match,
--    using the same rules as the lesson editor
--    (lib/mechanics/activity-mode-capabilities.ts).
-- 2. lessons.tags: tags are public, so strip "#", stray punctuation at the
--    ends, split "speaking, roleplay" into two tags, lowercase, de-duplicate,
--    max 15 × 30 characters (same rules as lib/lesson-tags.ts).

-- 1. Modes ---------------------------------------------------------------

-- Shared only
UPDATE lesson_activities SET mode = 'shared'
WHERE mechanic_id IN (
  'story_builder', 'talk_time', 'speed_debate', 'roleplay_quest', 'speaking_challenge',
  'debate_roulette', 'hidden_role', 'mission_briefing', 'drama_event', 'taboo',
  'elevator_pitch', 'jigsaw_reading', 'predict_verify', 'lesson_board'
)
AND mode IS DISTINCT FROM 'shared';

-- Individual only
UPDATE lesson_activities SET mode = 'individual'
WHERE mechanic_id IN (
  'swipe_battle', 'speed_match', 'fill_the_gap', 'word_cards', 'sentence_builder', 'find_the_mistake'
)
AND mode IS DISTINCT FROM 'individual';

-- Individual or vote
UPDATE lesson_activities SET mode = 'individual'
WHERE mechanic_id IN ('true_false', 'multiple_choice')
AND (mode IS NULL OR mode NOT IN ('individual', 'vote'));

-- Everything else: individual or shared
UPDATE lesson_activities SET mode = 'individual'
WHERE mechanic_id NOT IN (
  'story_builder', 'talk_time', 'speed_debate', 'roleplay_quest', 'speaking_challenge',
  'debate_roulette', 'hidden_role', 'mission_briefing', 'drama_event', 'taboo',
  'elevator_pitch', 'jigsaw_reading', 'predict_verify', 'lesson_board',
  'swipe_battle', 'speed_match', 'fill_the_gap', 'word_cards', 'sentence_builder', 'find_the_mistake',
  'true_false', 'multiple_choice'
)
AND (mode IS NULL OR mode NOT IN ('individual', 'shared'));

-- 2. Tags ----------------------------------------------------------------

WITH parts AS (
  SELECT
    l.id,
    btrim(left(
      regexp_replace(
        regexp_replace(
          regexp_replace(lower(p.part), '\s+', ' ', 'g'),
          '^[\s#.,;:!?''"«»()\[\]-]+', ''),
        '[\s.,;:!?''"«»()\[\]-]+$', ''),
      30)) AS tag,
    u.ord * 1000 + p.pord AS ord
  FROM lessons l
  CROSS JOIN LATERAL unnest(l.tags) WITH ORDINALITY AS u(raw, ord)
  CROSS JOIN LATERAL regexp_split_to_table(u.raw, '[,;\n]') WITH ORDINALITY AS p(part, pord)
  WHERE cardinality(l.tags) > 0
),
firsts AS (
  SELECT id, tag, min(ord) AS ord
  FROM parts
  WHERE tag <> ''
  GROUP BY id, tag
),
ranked AS (
  SELECT id, tag, ord, row_number() OVER (PARTITION BY id ORDER BY ord) AS n
  FROM firsts
),
clean AS (
  SELECT l.id,
         coalesce(
           (SELECT array_agg(r.tag ORDER BY r.ord) FROM ranked r WHERE r.id = l.id AND r.n <= 15),
           '{}'::text[]
         ) AS tags
  FROM lessons l
  WHERE cardinality(l.tags) > 0
)
UPDATE lessons l
SET tags = c.tags
FROM clean c
WHERE l.id = c.id
  AND l.tags IS DISTINCT FROM c.tags;
