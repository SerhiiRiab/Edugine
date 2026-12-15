-- 102: PUT /api/sets/<id> can also edit the set's own text
-- (content_sets.description): shared useful phrases (Speed Debate, Debate
-- Roulette, Elevator Pitch), the scenario (Roleplay Quest, Hidden Role,
-- Mission Briefing, Drama Event), questions (Jigsaw Reading)…
--
-- update_set() gets a 4th parameter, p_description: NULL = keep, '' = clear.
-- Items are replaced only when the payload has "items" (left out = kept).
-- The 101 version (3 parameters) is dropped, so code that sends
-- p_description fails cleanly until this migration has run, instead of
-- the old function ignoring it. Code that calls with 3 parameters keeps
-- working (p_description defaults to NULL).
-- Same checks as 101: owner only, not a Lesson Board, not a set used in a
-- student test. Only the service role may call it. Idempotent.

DROP FUNCTION IF EXISTS update_set(UUID, UUID, JSONB);

CREATE OR REPLACE FUNCTION update_set(p_owner UUID, p_set UUID, p JSONB, p_description TEXT DEFAULT NULL)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_row content_sets%ROWTYPE;
  it    JSONB;
  j     INT := 0;
BEGIN
  SELECT * INTO v_row FROM content_sets WHERE id = p_set FOR UPDATE;
  IF NOT FOUND OR v_row.owner_id <> p_owner THEN
    RAISE EXCEPTION 'set_not_found' USING ERRCODE = 'P0002';
  END IF;
  IF v_row.mechanic_id = 'lesson_board' THEN
    RAISE EXCEPTION 'set_is_lesson_board' USING ERRCODE = 'P0001';
  END IF;
  IF EXISTS (
    SELECT 1 FROM lesson_activities la JOIN lessons l ON l.id = la.lesson_id
    WHERE la.content_set_id = p_set AND l.self_serve
  ) THEN
    RAISE EXCEPTION 'set_in_student_test' USING ERRCODE = 'P0001';
  END IF;

  UPDATE content_sets
  SET title = COALESCE(NULLIF(p->>'title', ''), title),
      description = CASE WHEN p_description IS NULL THEN description
                         ELSE NULLIF(p_description, '') END
  WHERE id = p_set;

  IF p ? 'items' THEN
    DELETE FROM content_items WHERE set_id = p_set;
    FOR it IN SELECT value FROM jsonb_array_elements(COALESCE(p->'items', '[]'::jsonb)) LOOP
      INSERT INTO content_items (set_id, position, data, item_code, cluster_code)
      VALUES (p_set, j, it->'data', NULLIF(it->>'item_code', ''), NULLIF(it->>'cluster_code', ''));
      j := j + 1;
    END LOOP;
  END IF;

  RETURN p_set;
END;
$$;

REVOKE ALL ON FUNCTION update_set(UUID, UUID, JSONB, TEXT) FROM PUBLIC;
REVOKE ALL ON FUNCTION update_set(UUID, UUID, JSONB, TEXT) FROM anon, authenticated;
GRANT EXECUTE ON FUNCTION update_set(UUID, UUID, JSONB, TEXT) TO service_role;
