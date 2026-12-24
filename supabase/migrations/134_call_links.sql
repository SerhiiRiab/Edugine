-- ============================================================
-- Edugine — Call links (Zoom / Meet) for live lessons (stage 3, У4 / В4)
-- Run manually in Supabase SQL Editor, after 133. Safe to re-run.
-- ============================================================
-- A call link is kept for a student (profiles.call_link) and for a group
-- (student_groups.call_link); the host can set a one-off link for one live
-- session (session_call_links). An invited student sees the link on their
-- «Урок іде зараз» card: the session's one-off link, else their own, else
-- the link of the host's group they are in.
-- Written only by server code (service role) after role checks.

ALTER TABLE public.profiles      ADD COLUMN IF NOT EXISTS call_link TEXT;
ALTER TABLE public.student_groups ADD COLUMN IF NOT EXISTS call_link TEXT;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'profiles_call_link_check') THEN
    ALTER TABLE public.profiles ADD CONSTRAINT profiles_call_link_check
      CHECK (call_link IS NULL OR (call_link ~ '^https://' AND length(call_link) <= 500));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'student_groups_call_link_check') THEN
    ALTER TABLE public.student_groups ADD CONSTRAINT student_groups_call_link_check
      CHECK (call_link IS NULL OR (call_link ~ '^https://' AND length(call_link) <= 500));
  END IF;
END $$;

-- One-off link for one live session; goes with the session.
CREATE TABLE IF NOT EXISTS public.session_call_links (
  session_id  UUID PRIMARY KEY REFERENCES public.sessions(id) ON DELETE CASCADE,
  url         TEXT NOT NULL CHECK (url ~ '^https://' AND length(url) <= 500),
  set_by      UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.session_call_links ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.session_call_links FROM anon, authenticated;

-- ── profiles.call_link: end users never set or read it ──────────────────────
CREATE OR REPLACE FUNCTION public.protect_profile_call_link()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF current_user IN ('authenticated', 'anon') THEN
    IF TG_OP = 'INSERT' THEN
      NEW.call_link := NULL;
    ELSE
      NEW.call_link := OLD.call_link;
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS profiles_protect_call_link ON public.profiles;
CREATE TRIGGER profiles_protect_call_link
  BEFORE INSERT OR UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.protect_profile_call_link();

-- 133's regrant_profiles_select() now also leaves out call_link.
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
    AND column_name NOT IN ('email', 'added_by', 'added_at', 'invite_sent_at', 'tutor_id', 'student_status', 'call_link');

  EXECUTE 'REVOKE SELECT ON public.profiles FROM anon, authenticated';
  EXECUTE format('GRANT SELECT (%s) ON public.profiles TO anon, authenticated', cols);
END;
$$;

REVOKE ALL ON FUNCTION public.regrant_profiles_select() FROM public, anon, authenticated;

SELECT public.regrant_profiles_select();
