-- 095: whole-lesson import (POST /api/import/lesson and «Import lesson (JSON)»).
--
-- 1. tutor_api_keys — personal API keys of staff (tutor / coordinator /
--    admin). The key itself is shown once; only its SHA-256 is stored.
--    The owner reads and revokes their own keys; lookups by hash happen in
--    server code with the service role.
-- 2. import_lesson(owner, payload) — writes a lesson, its content sets,
--    items and activities in ONE transaction (all or nothing). The payload is
--    validated in server code first (src/lib/lesson-import/); only the
--    service role may call this function.
-- Idempotent: safe to re-run.

-- ── 1. API keys ──────────────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS tutor_api_keys (
  id           UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id     UUID        NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  name         TEXT        NOT NULL CHECK (char_length(name) BETWEEN 1 AND 60),
  prefix       TEXT        NOT NULL,
  key_hash     TEXT        NOT NULL UNIQUE,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  last_used_at TIMESTAMPTZ,
  revoked_at   TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS tutor_api_keys_owner_idx ON tutor_api_keys (owner_id, created_at DESC);

ALTER TABLE tutor_api_keys ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "tutor_api_keys_select_own" ON tutor_api_keys;
CREATE POLICY "tutor_api_keys_select_own" ON tutor_api_keys
  FOR SELECT TO authenticated USING (owner_id = auth.uid());

-- Inserts and revokes go through server actions (service role), which check
-- the role and the per-user limit; no insert/update/delete policy here.

-- The hash never needs to reach a browser.
REVOKE SELECT ON tutor_api_keys FROM anon, authenticated;
GRANT SELECT (id, owner_id, name, prefix, created_at, last_used_at, revoked_at)
  ON tutor_api_keys TO authenticated;

-- ── 2. Transactional import ──────────────────────────────────────────────────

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
  INSERT INTO lessons (owner_id, title, description, language, level, map_codes, visibility)
  VALUES (
    p_owner,
    p->>'title',
    NULLIF(p->>'description', ''),
    v_lang,
    NULLIF(p->>'level', ''),
    COALESCE(ARRAY(SELECT jsonb_array_elements_text(COALESCE(p->'map_codes', '[]'::jsonb))), '{}'),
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
