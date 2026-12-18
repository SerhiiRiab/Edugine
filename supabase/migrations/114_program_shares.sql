-- ============================================================
-- Edugine — School programs shared with Englobal tutors (read-only)
-- Run manually in Supabase SQL Editor, after 113. Safe to re-run.
-- ============================================================
-- A coordinator or admin shares a school program (owned by a coordinator /
-- admin) with chosen Englobal tutors (113: profiles.school_tutor). The tutor
-- then sees the program and its lessons and can run them live, but can't
-- edit anything: only SELECT policies are added here, the owner-only write
-- policies stay as they are.
--
-- A share works only while the tutor is still the school's (an Englobal
-- tutor, or a coordinator / admin): unmarking the tutor in Users hides every
-- program shared with them at once, without deleting the rows.
--
-- Rows are written by server code with the service role after the checks
-- (lib/actions/program-shares.ts); a tutor can only read their own rows.

CREATE TABLE IF NOT EXISTS public.program_shares (
  program_id UUID NOT NULL REFERENCES public.programs(id) ON DELETE CASCADE,
  tutor_id   UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  shared_by  UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (program_id, tutor_id)
);

CREATE INDEX IF NOT EXISTS program_shares_tutor_idx ON public.program_shares(tutor_id);

ALTER TABLE public.program_shares ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "program_shares_own_read" ON public.program_shares;
CREATE POLICY "program_shares_own_read" ON public.program_shares
  FOR SELECT USING (tutor_id = (SELECT auth.uid()));

REVOKE ALL ON public.program_shares FROM anon;
GRANT SELECT ON public.program_shares TO authenticated;

-- ── What the signed-in user may read through shares ──────────────────────
-- SECURITY DEFINER so the policies below don't recurse into each other's
-- RLS. Each returns ids for auth.uid() only; used as
-- "id IN (SELECT …)" so it runs once per query, not once per row.

CREATE OR REPLACE FUNCTION public.my_shared_program_ids()
RETURNS SETOF UUID
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT s.program_id
  FROM program_shares s
  JOIN profiles p ON p.id = s.tutor_id
  WHERE s.tutor_id = auth.uid()
    AND (p.role IN ('coordinator', 'admin') OR (p.role = 'tutor' AND p.school_tutor))
$$;

CREATE OR REPLACE FUNCTION public.my_shared_lesson_ids()
RETURNS SETOF UUID
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT DISTINCT pl.lesson_id
  FROM program_lessons pl
  WHERE pl.program_id IN (SELECT public.my_shared_program_ids())
$$;

CREATE OR REPLACE FUNCTION public.my_shared_set_ids()
RETURNS SETOF UUID
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT DISTINCT la.content_set_id
  FROM lesson_activities la
  WHERE la.content_set_id IS NOT NULL
    AND la.lesson_id IN (SELECT public.my_shared_lesson_ids())
$$;

REVOKE ALL ON FUNCTION public.my_shared_program_ids() FROM public;
REVOKE ALL ON FUNCTION public.my_shared_lesson_ids() FROM public;
REVOKE ALL ON FUNCTION public.my_shared_set_ids() FROM public;
-- anon too: the policies run for every caller (anon simply gets no ids).
GRANT EXECUTE ON FUNCTION public.my_shared_program_ids() TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.my_shared_lesson_ids() TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.my_shared_set_ids() TO anon, authenticated;

-- ── Read-only policies ───────────────────────────────────────────────────

DROP POLICY IF EXISTS "programs_shared_read" ON public.programs;
CREATE POLICY "programs_shared_read" ON public.programs
  FOR SELECT USING (id IN (SELECT public.my_shared_program_ids()));

DROP POLICY IF EXISTS "program_lessons_shared_read" ON public.program_lessons;
CREATE POLICY "program_lessons_shared_read" ON public.program_lessons
  FOR SELECT USING (program_id IN (SELECT public.my_shared_program_ids()));

DROP POLICY IF EXISTS "program_modules_shared_read" ON public.program_modules;
CREATE POLICY "program_modules_shared_read" ON public.program_modules
  FOR SELECT USING (program_id IN (SELECT public.my_shared_program_ids()));

DROP POLICY IF EXISTS "lessons_shared_read" ON public.lessons;
CREATE POLICY "lessons_shared_read" ON public.lessons
  FOR SELECT USING (id IN (SELECT public.my_shared_lesson_ids()));

DROP POLICY IF EXISTS "lesson_activities_shared_read" ON public.lesson_activities;
CREATE POLICY "lesson_activities_shared_read" ON public.lesson_activities
  FOR SELECT USING (lesson_id IN (SELECT public.my_shared_lesson_ids()));

DROP POLICY IF EXISTS "content_sets_shared_read" ON public.content_sets;
CREATE POLICY "content_sets_shared_read" ON public.content_sets
  FOR SELECT USING (id IN (SELECT public.my_shared_set_ids()));

DROP POLICY IF EXISTS "content_items_shared_read" ON public.content_items;
CREATE POLICY "content_items_shared_read" ON public.content_items
  FOR SELECT USING (set_id IN (SELECT public.my_shared_set_ids()));
