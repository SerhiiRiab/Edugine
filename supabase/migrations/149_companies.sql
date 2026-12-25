-- 149_companies.sql
-- Corporate clients (owner, 2026-12-25): the coordinator keeps a list of
-- companies and sets the company a student works at. Later: reports per
-- company and filtering students by company. Service-role reads / writes
-- only (coordinators / admins, role checked in the server actions).
-- profiles.company_id is hidden from anon / authenticated like email and set
-- only by server code (guard trigger). Run after 148. Safe to re-run.

CREATE TABLE IF NOT EXISTS public.companies (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name          TEXT NOT NULL CHECK (length(btrim(name)) BETWEEN 1 AND 120),
  contact_name  TEXT CHECK (contact_name IS NULL OR length(contact_name) <= 120),
  contact_email TEXT CHECK (contact_email IS NULL OR length(contact_email) <= 200),
  note          TEXT CHECK (note IS NULL OR length(note) <= 2000),
  created_by    UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS companies_name_once ON public.companies (lower(btrim(name)));
ALTER TABLE public.companies ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.companies FROM anon, authenticated;

-- The company a student works at (none = a private client).
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS company_id UUID REFERENCES public.companies(id) ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS profiles_company_id ON public.profiles (company_id) WHERE company_id IS NOT NULL;

-- ── profiles.company_id: end users never set or read it ─────────────────────
CREATE OR REPLACE FUNCTION public.protect_profile_company()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF current_user IN ('authenticated', 'anon') THEN
    IF TG_OP = 'INSERT' THEN
      NEW.company_id := NULL;
    ELSE
      NEW.company_id := OLD.company_id;
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS profiles_protect_company ON public.profiles;
CREATE TRIGGER profiles_protect_company
  BEFORE INSERT OR UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.protect_profile_company();

-- Same column list as 134, plus company_id.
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
    AND column_name NOT IN ('email', 'added_by', 'added_at', 'invite_sent_at', 'tutor_id', 'student_status', 'call_link', 'company_id');

  EXECUTE 'REVOKE SELECT ON public.profiles FROM anon, authenticated';
  EXECUTE format('GRANT SELECT (%s) ON public.profiles TO anon, authenticated', cols);
END;
$$;

REVOKE ALL ON FUNCTION public.regrant_profiles_select() FROM public, anon, authenticated;

SELECT public.regrant_profiles_select();
