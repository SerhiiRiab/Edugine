-- 098: one-off content fixes found by the live-site review (safe to re-run;
-- on a database without these rows nothing happens).
--
-- 1. «Presenting Lab Results: Data That Speaks» → Sorting «How to Talk About
--    Data»: the category «Emphasising importance» had no cards.
-- 2. «Passport Lost! Survival English for Travellers» → Sorting «Lost Your
--    Passport — Do This, Not That»: the category «Do» had no cards.
-- 3. «Conditionals B2 — The Contingency Plan»: the Swipe Battle «Crisis or
--    Opportunity?» was in the lesson twice; the second copy is removed and
--    the activities after it move up one place.
-- Fixed in SQL rather than through PUT /api/lessons/<id>, which would also
-- copy every set these lessons share with other lessons.

-- 1. Emphasising importance (only while the category is still empty)
UPDATE content_items
SET data = data || jsonb_build_object(
  'name', 'Emphasising importance',
  'blocks', jsonb_build_array(
    'It is worth noting that this method required no extra equipment.',
    'Most importantly, all three samples gave the same result.',
    'What is particularly striking is the consistency of the measurements.',
    'These findings are crucial for scaling up the process.'
  ))
WHERE set_id = 'd384cf14-0c68-40be-b2ca-1ce94fc3c204'
  AND btrim(data->>'name') = 'Emphasising importance'
  AND jsonb_array_length(coalesce(data->'blocks', '[]'::jsonb)) = 0;

-- 2. Do (only while the category is still empty)
UPDATE content_items
SET data = data || jsonb_build_object(
  'name', 'Do',
  'blocks', jsonb_build_array(
    'Report the loss to the local police and ask for a copy of the report',
    'Contact your embassy or consulate as soon as possible',
    'Check your bag, your hotel room and the places you visited today',
    'Tell the hotel reception and ask them for help',
    'Call your airline if your flight leaves soon',
    'Keep a photo of your passport on your phone'
  ))
WHERE set_id = '0cac0d50-5330-447f-905a-a88434e83335'
  AND btrim(data->>'name') = 'Do'
  AND jsonb_array_length(coalesce(data->'blocks', '[]'::jsonb)) = 0;

-- 3. Remove the duplicate Swipe Battle, keep the first one, close the gap.
DO $$
DECLARE
  v_lesson CONSTANT uuid := '4557db47-8ce0-4056-a26e-c730d2a7b08d';
  v_set    CONSTANT uuid := 'de2a14cf-af00-436b-a748-c55a3902b817';
  v_pos    int;
BEGIN
  LOOP
    SELECT max(position) INTO v_pos
    FROM lesson_activities
    WHERE lesson_id = v_lesson AND content_set_id = v_set
    HAVING count(*) > 1;
    EXIT WHEN v_pos IS NULL;

    DELETE FROM lesson_activities
    WHERE lesson_id = v_lesson AND content_set_id = v_set AND position = v_pos;

    -- Two steps so UNIQUE(lesson_id, position) never collides.
    UPDATE lesson_activities SET position = -position
    WHERE lesson_id = v_lesson AND position > v_pos;
    UPDATE lesson_activities SET position = -position - 1
    WHERE lesson_id = v_lesson AND position < 0;
  END LOOP;
END $$;
