-- ============================================================
-- Edugine — A lesson can only use its owner's own activities
-- ============================================================
-- lesson_activities_owner_all (056) only checked that the lesson is yours,
-- not the content_set. Sets of public / unlisted lessons are readable by any
-- tutor (content_sets_public_lesson_read, …), so a tutor could insert or
-- re-point a lesson_activities row at someone else's set straight through
-- the API: the author's later edits would then change that tutor's lesson
-- (and old copies did exactly this before 104). Tutors are untrusted
-- (anyone can sign up), so the database now refuses it.
--
-- USING is unchanged (you can read / delete your lesson's rows); WITH CHECK
-- adds "the set is yours too" for INSERT and UPDATE. Checked before writing
-- this: no row breaks it (stage 1b query 2 = 0 after 104).
-- Server code that runs as the service role or SECURITY DEFINER
-- (import_lesson 095, update_lesson 096, update_set 101) does its own owner
-- checks and isn't affected; duplicateLesson() links the copier's own new
-- sets, so it passes.
-- The set check goes through a SECURITY DEFINER helper: reading content_sets
-- under RLS from this policy would recurse (content_sets' public-read
-- policies read lesson_activities).

CREATE OR REPLACE FUNCTION is_own_content_set(p_set_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM content_sets
    WHERE id = p_set_id AND owner_id = auth.uid()
  )
$$;

REVOKE ALL ON FUNCTION is_own_content_set(UUID) FROM PUBLIC;
REVOKE ALL ON FUNCTION is_own_content_set(UUID) FROM anon;
GRANT EXECUTE ON FUNCTION is_own_content_set(UUID) TO authenticated;

DROP POLICY IF EXISTS "lesson_activities_owner_all" ON lesson_activities;
CREATE POLICY "lesson_activities_owner_all" ON lesson_activities
  FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM lessons
      WHERE lessons.id = lesson_activities.lesson_id
        AND lessons.owner_id = (select auth.uid())
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM lessons
      WHERE lessons.id = lesson_activities.lesson_id
        AND lessons.owner_id = (select auth.uid())
    )
    AND is_own_content_set(lesson_activities.content_set_id)
  );
