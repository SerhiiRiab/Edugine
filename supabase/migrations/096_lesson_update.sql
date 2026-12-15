-- 096: edit an existing lesson from JSON (PUT /api/lessons/<id>, admin key).
--
-- update_lesson(owner, lesson, payload) replaces the lesson's fields and its
-- activity list in ONE transaction (all or nothing). The payload is validated
-- in server code first (src/lib/lesson-import/); only the service role may
-- call this function.
--   • activity with "set_id": that content set (already in this lesson, owned
--     by the owner) keeps its id and activity config; title, mode, position
--     change, its items are replaced (unless "keep_items": lesson board).
--   • activity without "set_id": a new content set, as in import_lesson (095).
--   • activities left out: unlinked from the lesson; their content sets stay
--     in My Activities.
--   • "map_codes" absent → the lesson's codes are kept.
-- Refused: not the owner, a student test lesson (self_serve), a set that is
-- not in this lesson or is also used by another lesson.
-- Idempotent: safe to re-run.

CREATE OR REPLACE FUNCTION update_lesson(p_owner UUID, p_lesson UUID, p JSONB)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_row    lessons%ROWTYPE;
  v_lang   TEXT := COALESCE(NULLIF(p->>'language', ''), 'en');
  v_set    UUID;
  v_act    UUID;
  v_keep   UUID[] := '{}';
  a        JSONB;
  it       JSONB;
  i        INT := 0;
  j        INT;
BEGIN
  SELECT * INTO v_row FROM lessons WHERE id = p_lesson FOR UPDATE;
  IF NOT FOUND OR v_row.owner_id <> p_owner THEN
    RAISE EXCEPTION 'lesson_not_found' USING ERRCODE = 'P0002';
  END IF;
  IF v_row.self_serve THEN
    RAISE EXCEPTION 'lesson_is_student_test' USING ERRCODE = 'P0001';
  END IF;

  UPDATE lessons SET
    title       = p->>'title',
    description = NULLIF(p->>'description', ''),
    language    = v_lang,
    level       = NULLIF(p->>'level', ''),
    map_codes   = CASE WHEN p ? 'map_codes'
                    THEN COALESCE(ARRAY(SELECT jsonb_array_elements_text(p->'map_codes')), '{}')
                    ELSE map_codes END
  WHERE id = p_lesson;

  -- Activities that stay: check them first, before anything moves.
  FOR a IN SELECT value FROM jsonb_array_elements(p->'activities') LOOP
    IF a ? 'set_id' THEN
      v_set := (a->>'set_id')::uuid;
      SELECT la.id INTO v_act FROM lesson_activities la
        WHERE la.lesson_id = p_lesson AND la.content_set_id = v_set
        ORDER BY la.position LIMIT 1;
      IF v_act IS NULL OR v_act = ANY (v_keep) THEN
        RAISE EXCEPTION 'set_not_in_lesson:%', v_set USING ERRCODE = 'P0001';
      END IF;
      IF NOT EXISTS (SELECT 1 FROM content_sets WHERE id = v_set AND owner_id = p_owner) THEN
        RAISE EXCEPTION 'set_not_in_lesson:%', v_set USING ERRCODE = 'P0001';
      END IF;
      IF EXISTS (SELECT 1 FROM lesson_activities WHERE content_set_id = v_set AND lesson_id <> p_lesson) THEN
        RAISE EXCEPTION 'set_shared:%', v_set USING ERRCODE = 'P0001';
      END IF;
      v_keep := v_keep || v_act;
    END IF;
  END LOOP;

  -- Unlink what was left out; park the rest on negative positions so the
  -- UNIQUE(lesson_id, position) never collides while re-numbering.
  DELETE FROM lesson_activities WHERE lesson_id = p_lesson AND NOT (id = ANY (v_keep));
  UPDATE lesson_activities SET position = -1 - position WHERE lesson_id = p_lesson;

  FOR a IN SELECT value FROM jsonb_array_elements(p->'activities') LOOP
    IF a ? 'set_id' THEN
      v_set := (a->>'set_id')::uuid;
      UPDATE content_sets SET title = a->>'title', language = v_lang WHERE id = v_set;
      IF NOT COALESCE((a->>'keep_items')::boolean, false) THEN
        DELETE FROM content_items WHERE set_id = v_set;
        j := 0;
        FOR it IN SELECT value FROM jsonb_array_elements(COALESCE(a->'items', '[]'::jsonb)) LOOP
          INSERT INTO content_items (set_id, position, data, item_code, cluster_code)
          VALUES (v_set, j, it->'data', NULLIF(it->>'item_code', ''), NULLIF(it->>'cluster_code', ''));
          j := j + 1;
        END LOOP;
      END IF;
      UPDATE lesson_activities SET mode = a->>'mode', position = i
        WHERE id = (SELECT la.id FROM lesson_activities la
                    WHERE la.lesson_id = p_lesson AND la.content_set_id = v_set
                    ORDER BY la.position DESC LIMIT 1);
    ELSE
      INSERT INTO content_sets (owner_id, title, language, mechanic_id)
      VALUES (p_owner, a->>'title', v_lang, a->>'mechanic_id')
      RETURNING id INTO v_set;
      j := 0;
      FOR it IN SELECT value FROM jsonb_array_elements(COALESCE(a->'items', '[]'::jsonb)) LOOP
        INSERT INTO content_items (set_id, position, data, item_code, cluster_code)
        VALUES (v_set, j, it->'data', NULLIF(it->>'item_code', ''), NULLIF(it->>'cluster_code', ''));
        j := j + 1;
      END LOOP;
      INSERT INTO lesson_activities (lesson_id, content_set_id, mechanic_id, mode, position, config)
      VALUES (p_lesson, v_set, a->>'mechanic_id', a->>'mode', i, '{}'::jsonb);
    END IF;
    i := i + 1;
  END LOOP;

  RETURN p_lesson;
END;
$$;

REVOKE ALL ON FUNCTION update_lesson(UUID, UUID, JSONB) FROM PUBLIC;
REVOKE ALL ON FUNCTION update_lesson(UUID, UUID, JSONB) FROM anon, authenticated;
GRANT EXECUTE ON FUNCTION update_lesson(UUID, UUID, JSONB) TO service_role;
