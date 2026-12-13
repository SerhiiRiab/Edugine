-- ============================================================
-- Edugine — Roles (student / tutor / coordinator / admin) and
-- student self-registration fields on profiles.
-- Run manually in Supabase SQL Editor. Safe to re-run.
-- ============================================================
-- profiles.id stays = auth.users.id (it is the "user_id" of the pilot spec):
-- lessons, content_sets, sessions… already reference profiles(id).
--
-- Roles:
--   student      self-registers from the public test link (anonymous Supabase
--                session first, email linked afterwards)
--   tutor        every existing account and every /signup account
--   coordinator  school staff; first one is set by hand (see bottom)
--   admin        platform owner
--
-- Who may change roles (enforced in set_user_role below, not in the app):
--   admin        anyone, any role (but not their own admin role — no lockout)
--   coordinator  anyone who is not an admin, to any role except admin
--   others       nobody

-- ── 1. Columns ──────────────────────────────────────────────────────────────

ALTER TABLE profiles
  ADD COLUMN IF NOT EXISTS role            TEXT NOT NULL DEFAULT 'tutor',
  ADD COLUMN IF NOT EXISTS goal            TEXT,
  ADD COLUMN IF NOT EXISTS consent_at      TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS consent_version TEXT;

ALTER TABLE profiles DROP CONSTRAINT IF EXISTS profiles_role_check;
ALTER TABLE profiles ADD CONSTRAINT profiles_role_check
  CHECK (role IN ('student', 'tutor', 'coordinator', 'admin'));

-- робота | переїзд | екзамен | для себе
ALTER TABLE profiles DROP CONSTRAINT IF EXISTS profiles_goal_check;
ALTER TABLE profiles ADD CONSTRAINT profiles_goal_check
  CHECK (goal IS NULL OR goal IN ('job', 'relocation', 'exam', 'self'));

-- An anonymous (not yet email-linked) student has no auth email.
ALTER TABLE profiles ALTER COLUMN email DROP NOT NULL;

CREATE INDEX IF NOT EXISTS profiles_role_idx ON profiles(role, created_at DESC);

-- Platform owner.
UPDATE profiles SET role = 'admin'
WHERE lower(email) = 'ryabushey@gmail.com' AND role <> 'admin';

-- ── 2. Role helpers (SECURITY DEFINER: read profiles without tripping its
--       own RLS policies, which call these) ──────────────────────────────────

CREATE OR REPLACE FUNCTION public.current_user_role()
RETURNS TEXT
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT role FROM profiles WHERE id = auth.uid()
$$;

CREATE OR REPLACE FUNCTION public.is_coordinator()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT coalesce((SELECT role IN ('coordinator', 'admin') FROM profiles WHERE id = auth.uid()), false)
$$;

CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT coalesce((SELECT role = 'admin' FROM profiles WHERE id = auth.uid()), false)
$$;

-- ── 3. New-user trigger: anonymous sign-ins become students ─────────────────
-- Same as 077 plus role. Anonymous users (signInAnonymously, used by the
-- public test link) have no email yet — hence email nullable above.

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (
    id, email, full_name, avatar_url, role,
    signup_source, utm_source, referrer, exclude_from_analytics
  )
  VALUES (
    new.id,
    new.email,
    new.raw_user_meta_data ->> 'full_name',
    new.raw_user_meta_data ->> 'avatar_url',
    CASE WHEN coalesce(new.is_anonymous, false) THEN 'student' ELSE 'tutor' END,
    left(nullif(new.raw_user_meta_data ->> 'signup_source', ''), 300),
    left(nullif(new.raw_user_meta_data ->> 'utm_source', ''), 100),
    left(nullif(new.raw_user_meta_data ->> 'referrer', ''), 500),
    coalesce(lower(new.email) LIKE 'qa-regress%', false)
  )
  ON CONFLICT (id) DO NOTHING;

  RETURN new;
EXCEPTION
  WHEN others THEN
    RAISE WARNING 'handle_new_user failed for user %: % %', new.id, sqlerrm, sqlstate;
    RETURN new;
END;
$$;

-- ── 4. Users can't change their own role (extends the 077/078 guard) ────────

CREATE OR REPLACE FUNCTION protect_profile_analytics_columns()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF current_user IN ('authenticated', 'anon') THEN
    -- Role: only via set_user_role() (SECURITY DEFINER, runs as owner)
    NEW.role                   := OLD.role;
    -- Billing / admin-only (078)
    NEW.plan                   := OLD.plan;
    NEW.pro_expires_at         := OLD.pro_expires_at;
    NEW.admin_note             := OLD.admin_note;
    -- Analytics (077)
    NEW.signup_source          := OLD.signup_source;
    NEW.utm_source             := OLD.utm_source;
    NEW.referrer               := OLD.referrer;
    NEW.invited                := OLD.invited;
    NEW.exclude_from_analytics := OLD.exclude_from_analytics;
    NEW.sessions_completed     := OLD.sessions_completed;
    NEW.sessions_completed_legacy := OLD.sessions_completed_legacy;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS profiles_protect_admin_columns ON profiles;
CREATE TRIGGER profiles_protect_admin_columns
  BEFORE UPDATE ON profiles
  FOR EACH ROW EXECUTE FUNCTION protect_profile_analytics_columns();

-- ── 5. Changing roles ───────────────────────────────────────────────────────

CREATE OR REPLACE FUNCTION public.set_user_role(target_id UUID, new_role TEXT)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  caller_role TEXT;
  target_role TEXT;
BEGIN
  IF new_role NOT IN ('student', 'tutor', 'coordinator', 'admin') THEN
    RAISE EXCEPTION 'invalid role %', new_role USING ERRCODE = '22023';
  END IF;

  SELECT role INTO caller_role FROM profiles WHERE id = auth.uid();
  SELECT role INTO target_role FROM profiles WHERE id = target_id;

  IF target_role IS NULL THEN
    RAISE EXCEPTION 'user not found' USING ERRCODE = 'P0002';
  END IF;

  IF caller_role = 'admin' THEN
    IF target_id = auth.uid() AND new_role <> 'admin' THEN
      RAISE EXCEPTION 'admin cannot remove their own admin role' USING ERRCODE = '42501';
    END IF;
  ELSIF caller_role = 'coordinator' THEN
    IF target_role = 'admin' OR new_role = 'admin' THEN
      RAISE EXCEPTION 'coordinator cannot change admin roles' USING ERRCODE = '42501';
    END IF;
  ELSE
    RAISE EXCEPTION 'not allowed' USING ERRCODE = '42501';
  END IF;

  UPDATE profiles SET role = new_role WHERE id = target_id;
END;
$$;

REVOKE ALL ON FUNCTION public.set_user_role(UUID, TEXT) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.set_user_role(UUID, TEXT) TO authenticated;

-- ── 6. RLS on profiles ──────────────────────────────────────────────────────
-- 038 opened every profile row to everyone (author names on public lessons).
-- Students must not be visible to the public, so narrow that to staff rows.
-- Kept from 001: profiles_select_own, profiles_update_own.

DROP POLICY IF EXISTS "profiles_select_public" ON profiles;
DROP POLICY IF EXISTS "profiles_select_staff_public" ON profiles;
CREATE POLICY "profiles_select_staff_public" ON profiles
  FOR SELECT USING (role IN ('tutor', 'coordinator', 'admin'));

DROP POLICY IF EXISTS "profiles_select_coordinator" ON profiles;
CREATE POLICY "profiles_select_coordinator" ON profiles
  FOR SELECT USING ((select public.is_coordinator()));

-- ── 7. First coordinator — set by hand, e.g.:
--   UPDATE profiles SET role = 'coordinator' WHERE lower(email) = 'name@school.com';
