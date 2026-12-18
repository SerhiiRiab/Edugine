-- 111: lesson vocabulary — the lesson's key words (stage 4·0).
--
-- lessons.vocabulary = [{ "word": "…", "meaning": "…", "example": "…" }]
-- ("example" optional; "meaning" = an explanation or a translation). At most
-- 40 words; the lengths are checked in server code
-- (src/lib/lesson-vocabulary.ts). Readable like the rest of the lesson: the
-- lesson summary for students (4a) will show it.
--
-- import_lesson (095) and update_lesson (096) are replaced with the same
-- bodies plus "vocabulary": an import stores it (absent = []); an edit sets
-- it when given ([] clears it) and keeps it when "vocabulary" is absent.
--
-- Idempotent: safe to re-run.

-- ── 1. Column ────────────────────────────────────────────────────────────────

ALTER TABLE lessons ADD COLUMN IF NOT EXISTS vocabulary JSONB NOT NULL DEFAULT '[]'::jsonb;

ALTER TABLE lessons DROP CONSTRAINT IF EXISTS lessons_vocabulary_shape;
ALTER TABLE lessons ADD CONSTRAINT lessons_vocabulary_shape
  CHECK (jsonb_typeof(vocabulary) = 'array' AND jsonb_array_length(vocabulary) <= 40);

-- ── 2. Import (095) with vocabulary ──────────────────────────────────────────

CREATE OR REPLACE FUNCTION import_lesson(p_owner UUID, p JSONB)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_lesson UUID;
  v_set    UUID;
  v_lang   TEXT := COALESCE(NULLIF(p->>'language', ''), 'en');
  a        JSONB;
  it       JSONB;
  i        INT := 0;
  j        INT;
BEGIN
  INSERT INTO lessons (owner_id, title, description, language, level, map_codes, vocabulary, visibility)
  VALUES (
    p_owner,
    p->>'title',
    NULLIF(p->>'description', ''),
    v_lang,
    NULLIF(p->>'level', ''),
    COALESCE(ARRAY(SELECT jsonb_array_elements_text(COALESCE(p->'map_codes', '[]'::jsonb))), '{}'),
    CASE WHEN jsonb_typeof(p->'vocabulary') = 'array' THEN p->'vocabulary' ELSE '[]'::jsonb END,
    'private'
  )
  RETURNING id INTO v_lesson;

  FOR a IN SELECT value FROM jsonb_array_elements(p->'activities') LOOP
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
    VALUES (v_lesson, v_set, a->>'mechanic_id', a->>'mode', i, '{}'::jsonb);
    i := i + 1;
  END LOOP;

  RETURN v_lesson;
END;
$$;

REVOKE ALL ON FUNCTION import_lesson(UUID, JSONB) FROM PUBLIC;
REVOKE ALL ON FUNCTION import_lesson(UUID, JSONB) FROM anon, authenticated;
GRANT EXECUTE ON FUNCTION import_lesson(UUID, JSONB) TO service_role;


-- ── 3. Update (096) with vocabulary ──────────────────────────────────────────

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
                    ELSE map_codes END,
    vocabulary  = CASE WHEN jsonb_typeof(p->'vocabulary') = 'array'
                    THEN p->'vocabulary'
                    ELSE vocabulary END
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

-- ── 4. Column privileges (103): the browser roles can read / write it too ───

SELECT regrant_lessons_columns();
