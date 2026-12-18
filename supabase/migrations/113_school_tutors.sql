-- ============================================================
-- Edugine — School tutors (the englobal school's own tutors)
-- Run manually in Supabase SQL Editor, after 112. Safe to re-run.
-- ============================================================
-- Anyone can sign up as a tutor, so the school's tutor pickers (trial
-- requests, groups) must offer only the school's own tutors. An admin marks
-- them: profiles.school_tutor = true. Coordinators and admins count as the
-- school's anyway (in the app, not stored here).
--
-- Only an admin changes the mark, through set_school_tutor(). A user can't
-- set it on their own profile: the trigger below keeps the old value for
-- end-user roles (inserts get false).

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS school_tutor BOOLEAN NOT NULL DEFAULT false;

CREATE OR REPLACE FUNCTION public.protect_profile_school_tutor()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF current_user IN ('authenticated', 'anon') THEN
    IF TG_OP = 'INSERT' THEN
      NEW.school_tutor := false;
    ELSE
      NEW.school_tutor := OLD.school_tutor;
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS profiles_protect_school_tutor ON public.profiles;
CREATE TRIGGER profiles_protect_school_tutor
  BEFORE INSERT OR UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.protect_profile_school_tutor();

CREATE OR REPLACE FUNCTION public.set_school_tutor(target_id UUID, value BOOLEAN)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  caller_role TEXT;
  target_role TEXT;
BEGIN
  SELECT role INTO caller_role FROM profiles WHERE id = auth.uid();
  IF caller_role IS DISTINCT FROM 'admin' THEN
    RAISE EXCEPTION 'not allowed' USING ERRCODE = '42501';
  END IF;

  SELECT role INTO target_role FROM profiles WHERE id = target_id;
  IF target_role IS NULL THEN
    RAISE EXCEPTION 'user not found' USING ERRCODE = 'P0002';
  END IF;
  IF target_role = 'student' AND value THEN
    RAISE EXCEPTION 'a student cannot be a school tutor' USING ERRCODE = '22023';
  END IF;

  UPDATE profiles SET school_tutor = coalesce(value, false) WHERE id = target_id;
END;
$$;

REVOKE ALL ON FUNCTION public.set_school_tutor(UUID, BOOLEAN) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.set_school_tutor(UUID, BOOLEAN) TO authenticated;

-- New profiles column → readable by anon/authenticated again (086).
SELECT public.regrant_profiles_select();
