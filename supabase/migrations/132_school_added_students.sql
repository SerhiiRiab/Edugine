-- ============================================================
-- Edugine — Students added by the school (stage 1a)
-- Run manually in Supabase SQL Editor, after 131. Safe to re-run.
-- ============================================================
-- A coordinator / admin adds a student on /school/students («Add student»);
-- the student gets an invitation and signs in with a code. The profile
-- remembers who added them and when the invitation went out:
--   added_by        the staff member who added the student
--   added_at        when
--   invite_sent_at  the last invitation email that went out
-- Written only by server code (service role). End users can't change them
-- (trigger below, like 113) and can't read them (column privileges, like
-- profiles.email in 086).

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS added_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS added_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS invite_sent_at TIMESTAMPTZ;

-- ── Guard: anon / authenticated never set these columns ─────────────────────
CREATE OR REPLACE FUNCTION public.protect_profile_school_added()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF current_user IN ('authenticated', 'anon') THEN
    IF TG_OP = 'INSERT' THEN
      NEW.added_by := NULL;
      NEW.added_at := NULL;
      NEW.invite_sent_at := NULL;
    ELSE
      NEW.added_by := OLD.added_by;
      NEW.added_at := OLD.added_at;
      NEW.invite_sent_at := OLD.invite_sent_at;
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS profiles_protect_school_added ON public.profiles;
CREATE TRIGGER profiles_protect_school_added
  BEFORE INSERT OR UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.protect_profile_school_added();

-- ── Not readable by end-user roles ──────────────────────────────────────────
-- 086's regrant_profiles_select() grants every column but email. It now
-- leaves out these three as well, so later migrations that call it keep them
-- hidden. Server code reads them with the service role.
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
    AND column_name NOT IN ('email', 'added_by', 'added_at', 'invite_sent_at');

  EXECUTE 'REVOKE SELECT ON public.profiles FROM anon, authenticated';
  EXECUTE format('GRANT SELECT (%s) ON public.profiles TO anon, authenticated', cols);
END;
$$;

REVOKE ALL ON FUNCTION public.regrant_profiles_select() FROM public, anon, authenticated;

SELECT public.regrant_profiles_select();
