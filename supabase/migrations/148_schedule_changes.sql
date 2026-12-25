-- 148_schedule_changes.sql
-- Move one lesson of the timetable (owner, 2026-12-25: no «cancel», only
-- «moved»). A row in schedule_lessons (146) for that date: moved_on +
-- moved_start + moved_end = the new date and time (Kyiv), or — the new date
-- is not known yet — cancelled = true, shown as «Moved, new date later» /
-- «Перенесено, нову дату повідомимо». The coordinator or the lesson's
-- teacher moves it; «Back to the usual time» clears both. The planned
-- lesson of that date stays keyed by the original date.
-- Service role only, like 146. Run after 147. Safe to re-run.

ALTER TABLE public.schedule_lessons
  ADD COLUMN IF NOT EXISTS moved_on    DATE,
  ADD COLUMN IF NOT EXISTS moved_start TIME,
  ADD COLUMN IF NOT EXISTS moved_end   TIME,
  ADD COLUMN IF NOT EXISTS reason      TEXT,
  ADD COLUMN IF NOT EXISTS changed_by  UUID REFERENCES public.profiles(id) ON DELETE SET NULL;

ALTER TABLE public.schedule_lessons DROP CONSTRAINT IF EXISTS schedule_lessons_move_whole;
ALTER TABLE public.schedule_lessons ADD CONSTRAINT schedule_lessons_move_whole CHECK (
  (moved_on IS NULL AND moved_start IS NULL AND moved_end IS NULL)
  OR (moved_on IS NOT NULL AND moved_start IS NOT NULL AND moved_end IS NOT NULL AND moved_end > moved_start)
);
ALTER TABLE public.schedule_lessons DROP CONSTRAINT IF EXISTS schedule_lessons_reason_len;
ALTER TABLE public.schedule_lessons ADD CONSTRAINT schedule_lessons_reason_len CHECK (reason IS NULL OR char_length(reason) <= 200);

CREATE INDEX IF NOT EXISTS schedule_lessons_moved_idx ON public.schedule_lessons (moved_on) WHERE moved_on IS NOT NULL;
