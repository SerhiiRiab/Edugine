-- ============================================================
-- Edugine — Hide lessons.map_codes from the browser
-- Run manually in Supabase SQL Editor, after 094. Safe to re-run.
-- ============================================================
-- 094 hid the competency-map codes in the UI only: public / unlisted lessons
-- are readable by anyone with the public API key, and RLS works per row, so
-- map_codes was readable too (and writable on a tutor's own lessons).
--
-- Same fix as profiles.email (086), with column privileges: the end-user
-- roles (anon, authenticated) may read, insert and update every lessons
-- column except map_codes. Server code reads and writes map_codes with the
-- service role (lesson editor for admins, duplication, the lesson API).
-- service_role and SECURITY DEFINER functions (import_lesson, update_lesson)
-- are unaffected. DELETE stays a table privilege (RLS decides, as before).
--
-- NOTE for future migrations: a column added to lessons is NOT readable or
-- writable by anon/authenticated until granted — call
-- SELECT regrant_lessons_columns(); at the end of that migration.

CREATE OR REPLACE FUNCTION public.regrant_lessons_columns()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  cols TEXT;
BEGIN
  SELECT string_agg(quote_ident(column_name), ', ' ORDER BY ordinal_position)
    INTO cols
  FROM information_schema.columns
  WHERE table_schema = 'public'
    AND table_name = 'lessons'
    AND column_name <> 'map_codes';

  EXECUTE 'REVOKE SELECT, INSERT, UPDATE ON public.lessons FROM anon, authenticated';
  EXECUTE 'REVOKE SELECT (map_codes), INSERT (map_codes), UPDATE (map_codes) ON public.lessons FROM anon, authenticated';
  EXECUTE format('GRANT SELECT (%1$s), INSERT (%1$s), UPDATE (%1$s) ON public.lessons TO anon, authenticated', cols);
END;
$$;

REVOKE ALL ON FUNCTION public.regrant_lessons_columns() FROM public, anon, authenticated;

SELECT regrant_lessons_columns();
