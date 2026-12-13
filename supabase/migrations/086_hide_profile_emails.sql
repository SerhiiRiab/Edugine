-- ============================================================
-- Edugine — Hide profiles.email from the browser
-- Run manually in Supabase SQL Editor, after 084/085. Safe to re-run.
-- ============================================================
-- 084 keeps tutor/coordinator profile rows publicly readable (author name on
-- public lessons). RLS works per row, not per column, so it also exposed
-- their email to anyone with the public API key.
--
-- Fix with column privileges: the end-user roles (anon, authenticated) may
-- read every profiles column except email. Server code that needs an email
-- (own profile, school cabinet, admin) reads it with the service role.
-- service_role and SECURITY DEFINER functions are unaffected.
--
-- NOTE for future migrations: a column added to profiles is NOT readable by
-- anon/authenticated until granted — call SELECT regrant_profiles_select();
-- at the end of that migration.

CREATE OR REPLACE FUNCTION public.regrant_profiles_select()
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
    AND table_name = 'profiles'
    AND column_name <> 'email';

  EXECUTE 'REVOKE SELECT ON public.profiles FROM anon, authenticated';
  EXECUTE format('GRANT SELECT (%s) ON public.profiles TO anon, authenticated', cols);
END;
$$;

REVOKE ALL ON FUNCTION public.regrant_profiles_select() FROM public, anon, authenticated;

SELECT public.regrant_profiles_select();
