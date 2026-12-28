-- 157: coordinators and admins read every school program (owner, 2026-12-28).
-- A school program = one owned by a coordinator or an admin. Before, a
-- coordinator saw another's program only in pickers (service role) and could
-- not open its lessons (Preview). Now my_shared_program_ids() also returns,
-- for a coordinator / admin caller, every program owned by a coordinator /
-- admin, so the read-only SELECT policies of 114 (programs, modules, program
-- lessons, lessons, activities, sets, items) cover them. Writes stay
-- owner-only. Safe to re-run.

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
  UNION
  SELECT pr.id
  FROM programs pr
  JOIN profiles owner ON owner.id = pr.tutor_id
  WHERE owner.role IN ('coordinator', 'admin')
    AND EXISTS (
      SELECT 1 FROM profiles me
      WHERE me.id = auth.uid() AND me.role IN ('coordinator', 'admin')
    )
$$;

REVOKE ALL ON FUNCTION public.my_shared_program_ids() FROM public;
GRANT EXECUTE ON FUNCTION public.my_shared_program_ids() TO anon, authenticated;
