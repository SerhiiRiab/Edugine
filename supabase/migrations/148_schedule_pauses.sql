-- 148_schedule_pauses.sql
-- (A new 148: the earlier «148_schedule_changes» was dropped and is not needed.)
-- Pause a group or a student in the timetable (owner, 2026-12-25): just
-- paused (until «Resume») or until a date (lessons come back by themselves
-- after it). While paused their lessons show nowhere and never count as
-- «didn't take place». One pause per group / student; «Resume» deletes it.
-- Dates are Kyiv dates. Service role only. Run after 147. Safe to re-run.

CREATE TABLE IF NOT EXISTS public.schedule_pauses (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  group_id     UUID REFERENCES public.student_groups(id) ON DELETE CASCADE,
  student_id   UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
  paused_from  DATE NOT NULL,
  paused_until DATE,
  paused_by    UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT schedule_pauses_one_target CHECK ((group_id IS NULL) <> (student_id IS NULL)),
  CONSTRAINT schedule_pauses_dates CHECK (paused_until IS NULL OR paused_until >= paused_from)
);
CREATE UNIQUE INDEX IF NOT EXISTS schedule_pauses_group_once   ON public.schedule_pauses (group_id)   WHERE group_id IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS schedule_pauses_student_once ON public.schedule_pauses (student_id) WHERE student_id IS NOT NULL;
ALTER TABLE public.schedule_pauses ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.schedule_pauses FROM anon, authenticated;
