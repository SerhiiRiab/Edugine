-- ============================================================
-- Edugine — A student's main tutor and status (stage 1b)
-- Run manually in Supabase SQL Editor, after 132. Safe to re-run.
-- ============================================================
-- A coordinator / admin names a student's main tutor (one per student;
-- changing it = picking another) and sets the student's status in the
-- school. NULL status = not enrolled yet (signed up by themselves / trial).
--   profiles.tutor_id        the main tutor (a school staff member)
--   profiles.student_status  learning | paused | left (NULL = not enrolled)
--   student_tutor_changes    who changed the main tutor, from whom to whom
-- Written only by server code (service role). End users can't change or
-- read the two columns (trigger + column privileges, like 132).

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS tutor_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS student_status TEXT;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'profiles_student_status_check') THEN
    ALTER TABLE public.profiles
      ADD CONSTRAINT profiles_student_status_check
      CHECK (student_status IS NULL OR student_status IN ('learning', 'paused', 'left'));
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS profiles_tutor_id_idx ON public.profiles (tutor_id) WHERE tutor_id IS NOT NULL;

-- Students the school already added (132) are learning.
UPDATE public.profiles
   SET student_status = 'learning'
 WHERE role = 'student' AND added_at IS NOT NULL AND student_status IS NULL;

-- ── Guard: anon / authenticated never set these columns ─────────────────────
CREATE OR REPLACE FUNCTION public.protect_profile_student_assignment()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF current_user IN ('authenticated', 'anon') THEN
    IF TG_OP = 'INSERT' THEN
      NEW.tutor_id := NULL;
      NEW.student_status := NULL;
    ELSE
      NEW.tutor_id := OLD.tutor_id;
      NEW.student_status := OLD.student_status;
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS profiles_protect_student_assignment ON public.profiles;
CREATE TRIGGER profiles_protect_student_assignment
  BEFORE INSERT OR UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.protect_profile_student_assignment();

-- ── History of main-tutor changes ───────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.student_tutor_changes (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id  UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  from_tutor  UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  to_tutor    UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  changed_by  UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  changed_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS student_tutor_changes_student_idx
  ON public.student_tutor_changes (student_id, changed_at DESC);

-- Service role only: no policies, no grants for end users.
ALTER TABLE public.student_tutor_changes ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.student_tutor_changes FROM anon, authenticated;

-- ── Not readable by end-user roles ──────────────────────────────────────────
-- 132's regrant_profiles_select() now also leaves out tutor_id and
-- student_status. Server code reads them with the service role.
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
    AND column_name NOT IN ('email', 'added_by', 'added_at', 'invite_sent_at', 'tutor_id', 'student_status');

  EXECUTE 'REVOKE SELECT ON public.profiles FROM anon, authenticated';
  EXECUTE format('GRANT SELECT (%s) ON public.profiles TO anon, authenticated', cols);
END;
$$;

REVOKE ALL ON FUNCTION public.regrant_profiles_select() FROM public, anon, authenticated;

SELECT public.regrant_profiles_select();
