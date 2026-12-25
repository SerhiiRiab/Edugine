-- 146_schedule.sql
-- Weekly timetable (owner, 2026-12-25). Coordinators / admins set
-- recurring slots for a group or one student: a weekday, start and end
-- (Kyiv time), the tutor. The tutor sees the coming lessons and starts one:
-- the group / student is invited at once.
--   schedule_slots   — one row per weekday slot («Mon 15:00–16:00»).
--   schedule_lessons — one date of a slot: the lesson the coordinator
--                      planned for it, or that date cancelled (later stages).
-- Service role only (no policies). Run after 145. Safe to re-run.

CREATE TABLE IF NOT EXISTS public.schedule_slots (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  group_id   UUID REFERENCES public.student_groups(id) ON DELETE CASCADE,
  student_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
  tutor_id   UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  weekday    SMALLINT NOT NULL CHECK (weekday BETWEEN 1 AND 7), -- ISO: 1 = Monday
  start_time TIME NOT NULL,
  end_time   TIME NOT NULL,
  starts_on  DATE,
  ends_on    DATE,
  created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT schedule_slots_one_target CHECK ((group_id IS NULL) <> (student_id IS NULL)),
  CONSTRAINT schedule_slots_times CHECK (end_time > start_time)
);
CREATE INDEX IF NOT EXISTS schedule_slots_tutor_idx   ON public.schedule_slots (tutor_id);
CREATE INDEX IF NOT EXISTS schedule_slots_group_idx   ON public.schedule_slots (group_id);
CREATE INDEX IF NOT EXISTS schedule_slots_student_idx ON public.schedule_slots (student_id);
ALTER TABLE public.schedule_slots ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.schedule_slots FROM anon, authenticated;

CREATE TABLE IF NOT EXISTS public.schedule_lessons (
  slot_id     UUID NOT NULL REFERENCES public.schedule_slots(id) ON DELETE CASCADE,
  occurs_on   DATE NOT NULL,
  lesson_id   UUID REFERENCES public.lessons(id) ON DELETE SET NULL,
  cancelled   BOOLEAN NOT NULL DEFAULT false,
  assigned_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (slot_id, occurs_on)
);
ALTER TABLE public.schedule_lessons ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.schedule_lessons FROM anon, authenticated;

-- ── Running a school lesson from the timetable ───────────────────────────
-- A school teacher may start any school lesson from the timetable. The host
-- page reads the lesson with the teacher's own rights, so while they host a
-- live session of a school lesson they may read it (read only, like 114).
-- Both the host and the lesson's owner must be school staff, so a tutor
-- who signed up on their own can't use this to read school lessons.
CREATE OR REPLACE FUNCTION public.my_hosted_school_lesson_ids()
RETURNS SETOF UUID
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT DISTINCT s.lesson_id
  FROM sessions s
  JOIN lessons l ON l.id = s.lesson_id
  JOIN profiles o ON o.id = l.owner_id
  JOIN profiles me ON me.id = s.host_id
  WHERE s.host_id = auth.uid()
    AND s.student_id IS NULL
    AND s.status IN ('waiting', 'active', 'paused')
    AND NOT COALESCE(l.self_serve, false)
    AND NOT COALESCE(l.is_copy, false)
    AND (me.role IN ('coordinator', 'admin') OR (me.role = 'tutor' AND me.school_tutor))
    AND (o.role IN ('coordinator', 'admin') OR (o.role = 'tutor' AND o.school_tutor))
$$;

CREATE OR REPLACE FUNCTION public.my_hosted_school_set_ids()
RETURNS SETOF UUID
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT DISTINCT la.content_set_id
  FROM lesson_activities la
  WHERE la.content_set_id IS NOT NULL
    AND la.lesson_id IN (SELECT public.my_hosted_school_lesson_ids())
$$;

REVOKE ALL ON FUNCTION public.my_hosted_school_lesson_ids() FROM public;
REVOKE ALL ON FUNCTION public.my_hosted_school_set_ids() FROM public;
GRANT EXECUTE ON FUNCTION public.my_hosted_school_lesson_ids() TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.my_hosted_school_set_ids() TO anon, authenticated;

DROP POLICY IF EXISTS "lessons_hosted_school_read" ON public.lessons;
CREATE POLICY "lessons_hosted_school_read" ON public.lessons
  FOR SELECT USING (id IN (SELECT public.my_hosted_school_lesson_ids()));

DROP POLICY IF EXISTS "lesson_activities_hosted_school_read" ON public.lesson_activities;
CREATE POLICY "lesson_activities_hosted_school_read" ON public.lesson_activities
  FOR SELECT USING (lesson_id IN (SELECT public.my_hosted_school_lesson_ids()));

DROP POLICY IF EXISTS "content_sets_hosted_school_read" ON public.content_sets;
CREATE POLICY "content_sets_hosted_school_read" ON public.content_sets
  FOR SELECT USING (id IN (SELECT public.my_hosted_school_set_ids()));

DROP POLICY IF EXISTS "content_items_hosted_school_read" ON public.content_items;
CREATE POLICY "content_items_hosted_school_read" ON public.content_items
  FOR SELECT USING (set_id IN (SELECT public.my_hosted_school_set_ids()));
