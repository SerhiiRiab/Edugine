-- ============================================================
-- Edugine — Give old lesson copies their own activities
-- ============================================================
-- Since 6 Sep (6af8dc7) duplicateLesson() gives a copy its own fresh
-- content_set per activity (programs are copied through it too). Copies made
-- before that still point at the original's sets: editing an activity in the
-- copy silently edits the original, and the other way round (080 counted 179
-- such activities on 2026-11-10).
--
-- For every lesson_activities row of a copied lesson (lessons.is_copy) whose
-- set belongs to another owner, or is also used by the lesson it was copied
-- from (copied_from_lesson_id), this makes a new set the way duplicateLesson
-- does: owned by the copy's owner, same mechanic / title / description /
-- language / scene image / swipe labels, is_copy = true, copied_from_set_id =
-- the old set, copy_inferred = true (made afterwards, not at copy time); copies
-- its content_items with item_code and cluster_code; points the row at the
-- new set. One row → one new set, like duplicateLesson (a set used twice in a
-- copy gets two sets).
--
-- Left alone:
--   * the old sets and their items (never deleted): the original lesson keeps
--     using them; old session history / AI-fill rows that point at them stay
--     valid;
--   * a tutor's own set used in two of their own lessons, unless one lesson
--     is a copy of the other;
--   * sets of other owners in lessons that are NOT marked as copies — see
--     the PR (there is a code path that links them, so they are reported,
--     not changed here).
--
-- Idempotent: a moved row points at a set owned by the copy's owner that the
-- source lesson doesn't use, so a re-run finds nothing to do.

DO $$
DECLARE
  r      RECORD;
  v_new  UUID;
  v_rows INT := 0;
BEGIN
  FOR r IN
    SELECT la.id AS activity_id, la.content_set_id AS old_set, l.owner_id AS new_owner
    FROM lesson_activities la
    JOIN lessons l       ON l.id = la.lesson_id
    JOIN content_sets cs ON cs.id = la.content_set_id
    WHERE l.is_copy = true
      AND (
        cs.owner_id IS DISTINCT FROM l.owner_id
        OR (
          l.copied_from_lesson_id IS NOT NULL
          AND EXISTS (
            SELECT 1 FROM lesson_activities src
            WHERE src.lesson_id = l.copied_from_lesson_id
              AND src.content_set_id = la.content_set_id
          )
        )
      )
    ORDER BY la.lesson_id, la.position
    FOR UPDATE OF la
  LOOP
    INSERT INTO content_sets (
      owner_id, mechanic_id, title, description, language, scene_image_url,
      swipe_left_label, swipe_right_label, is_copy, copied_from_set_id, copy_inferred
    )
    SELECT r.new_owner, cs.mechanic_id, cs.title, cs.description, COALESCE(cs.language, 'en'),
           cs.scene_image_url, COALESCE(cs.swipe_left_label, ''), COALESCE(cs.swipe_right_label, ''),
           true, cs.id, true
    FROM content_sets cs
    WHERE cs.id = r.old_set
    RETURNING id INTO v_new;

    INSERT INTO content_items (set_id, position, data, item_code, cluster_code)
    SELECT v_new, ci.position, ci.data, ci.item_code, ci.cluster_code
    FROM content_items ci
    WHERE ci.set_id = r.old_set
    ORDER BY ci.position;

    UPDATE lesson_activities SET content_set_id = v_new WHERE id = r.activity_id;
    v_rows := v_rows + 1;
  END LOOP;

  RAISE NOTICE '104: % activities of copied lessons got their own set', v_rows;
END
$$;
