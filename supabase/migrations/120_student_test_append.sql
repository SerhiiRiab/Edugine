-- 120: append to a student test through the API (admin key only).
--
-- PUT /api/lessons/<id> and PUT /api/sets/<id> refuse student tests
-- (self_serve): students may be in the middle of one, and their answers and
-- maps point at its items. append_student_test() only ADDS — nothing already
-- in the test changes or is deleted:
--   p.append     = [{ set_id, items: [{ data, item_code, cluster_code }] }]
--                  → items after the last item of that activity
--   p.activities = [{ title, mechanic_id, mode, items }]
--                  → new activities after the last one
-- One transaction: all or nothing. Called by POST /api/lessons/<id>/test-append
-- (src/lib/lesson-import/server.ts, validated in test-append.ts).
--
-- Idempotent: safe to re-run (CREATE OR REPLACE).

CREATE OR REPLACE FUNCTION append_student_test(p_owner UUID, p_lesson UUID, p JSONB)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_row  lessons%ROWTYPE;
  v_lang TEXT;
  v_set  UUID;
  v_pos  INT;
  v_act  INT;
  a      JSONB;
  it     JSONB;
BEGIN
  SELECT * INTO v_row FROM lessons WHERE id = p_lesson FOR UPDATE;
  IF NOT FOUND OR v_row.owner_id <> p_owner THEN
    RAISE EXCEPTION 'lesson_not_found' USING ERRCODE = 'P0002';
  END IF;
  IF NOT COALESCE(v_row.self_serve, false) THEN
    RAISE EXCEPTION 'lesson_not_student_test' USING ERRCODE = 'P0001';
  END IF;
  v_lang := COALESCE(v_row.language, 'en');

  -- Lines at the end of existing activities (this lesson's own sets only).
  FOR a IN SELECT value FROM jsonb_array_elements(COALESCE(p->'append', '[]'::jsonb)) LOOP
    v_set := (a->>'set_id')::uuid;
    IF NOT EXISTS (SELECT 1 FROM lesson_activities WHERE lesson_id = p_lesson AND content_set_id = v_set)
       OR NOT EXISTS (SELECT 1 FROM content_sets WHERE id = v_set AND owner_id = p_owner) THEN
      RAISE EXCEPTION 'set_not_in_lesson:%', v_set USING ERRCODE = 'P0001';
    END IF;
    IF EXISTS (SELECT 1 FROM lesson_activities WHERE content_set_id = v_set AND lesson_id <> p_lesson) THEN
      RAISE EXCEPTION 'set_shared:%', v_set USING ERRCODE = 'P0001';
    END IF;
    SELECT COALESCE(MAX(position), -1) + 1 INTO v_pos FROM content_items WHERE set_id = v_set;
    FOR it IN SELECT value FROM jsonb_array_elements(COALESCE(a->'items', '[]'::jsonb)) LOOP
      INSERT INTO content_items (set_id, position, data, item_code, cluster_code)
      VALUES (v_set, v_pos, it->'data', NULLIF(it->>'item_code', ''), NULLIF(it->>'cluster_code', ''));
      v_pos := v_pos + 1;
    END LOOP;
  END LOOP;

  -- New activities after the last one.
  SELECT COALESCE(MAX(position), -1) + 1 INTO v_act FROM lesson_activities WHERE lesson_id = p_lesson;
  FOR a IN SELECT value FROM jsonb_array_elements(COALESCE(p->'activities', '[]'::jsonb)) LOOP
    INSERT INTO content_sets (owner_id, title, language, mechanic_id)
    VALUES (p_owner, a->>'title', v_lang, a->>'mechanic_id')
    RETURNING id INTO v_set;
    v_pos := 0;
    FOR it IN SELECT value FROM jsonb_array_elements(COALESCE(a->'items', '[]'::jsonb)) LOOP
      INSERT INTO content_items (set_id, position, data, item_code, cluster_code)
      VALUES (v_set, v_pos, it->'data', NULLIF(it->>'item_code', ''), NULLIF(it->>'cluster_code', ''));
      v_pos := v_pos + 1;
    END LOOP;
    INSERT INTO lesson_activities (lesson_id, content_set_id, mechanic_id, mode, position, config)
    VALUES (p_lesson, v_set, a->>'mechanic_id', a->>'mode', v_act, '{}'::jsonb);
    v_act := v_act + 1;
  END LOOP;

  RETURN p_lesson;
END;
$$;

REVOKE ALL ON FUNCTION append_student_test(UUID, UUID, JSONB) FROM PUBLIC;
REVOKE ALL ON FUNCTION append_student_test(UUID, UUID, JSONB) FROM anon, authenticated;
GRANT EXECUTE ON FUNCTION append_student_test(UUID, UUID, JSONB) TO service_role;
