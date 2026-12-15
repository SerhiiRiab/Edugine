-- 101: edit one activity (content set) in place — PUT /api/sets/<id>, admin key.
--
-- update_set(owner, set, payload) sets the title and replaces the items in
-- ONE transaction (all or nothing). Unlike PUT /api/lessons/<id>, a set used
-- by several lessons is NOT copied: the change shows in every lesson that
-- uses it (the API lists them). Payload is validated in server code first
-- (src/lib/lesson-import/); only the service role may call this.
-- Refused: not the owner, a Lesson Board (no content), a set used in a
-- student test lesson (self_serve) — students' answers stay intact.
-- Idempotent: safe to re-run.

CREATE OR REPLACE FUNCTION update_set(p_owner UUID, p_set UUID, p JSONB)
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

  UPDATE content_sets SET title = p->>'title' WHERE id = p_set;

  DELETE FROM content_items WHERE set_id = p_set;
  FOR it IN SELECT value FROM jsonb_array_elements(COALESCE(p->'items', '[]'::jsonb)) LOOP
    INSERT INTO content_items (set_id, position, data, item_code, cluster_code)
    VALUES (p_set, j, it->'data', NULLIF(it->>'item_code', ''), NULLIF(it->>'cluster_code', ''));
    j := j + 1;
  END LOOP;

  RETURN p_set;
END;
$$;

REVOKE ALL ON FUNCTION update_set(UUID, UUID, JSONB) FROM PUBLIC;
REVOKE ALL ON FUNCTION update_set(UUID, UUID, JSONB) FROM anon, authenticated;
GRANT EXECUTE ON FUNCTION update_set(UUID, UUID, JSONB) TO service_role;
