-- 162_lesson_rates.sql
-- Teacher's rate and the client's price per lesson, for a group or an
-- individual student (stage 15б, owner 2027-01-02). A change applies from
-- its date: every lesson takes the row whose effective_from is the latest
-- on or before the lesson's (Kyiv) date, so lessons before a change keep the
-- old values and nothing is recalculated. Rows are history: the app only
-- adds rows dated today or later (a second change on the same date replaces
-- that date's row). Money as numeric(10,2) with a currency code.
-- Service role only (coordinators / admins through server code).
-- Run after 148 (any order with 149–161). Safe to re-run.

CREATE TABLE IF NOT EXISTS public.lesson_rates (
  id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  group_id       UUID REFERENCES public.student_groups(id) ON DELETE CASCADE,
  student_id     UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
  effective_from DATE NOT NULL,
  teacher_rate   NUMERIC(10,2),
  client_price   NUMERIC(10,2),
  currency       TEXT NOT NULL DEFAULT 'UAH',
  set_by         UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT lesson_rates_one_target CHECK ((group_id IS NULL) <> (student_id IS NULL)),
  CONSTRAINT lesson_rates_amounts CHECK (
    (teacher_rate IS NULL OR teacher_rate >= 0) AND (client_price IS NULL OR client_price >= 0)
    AND (teacher_rate IS NOT NULL OR client_price IS NOT NULL)),
  CONSTRAINT lesson_rates_currency CHECK (currency IN ('UAH', 'EUR', 'USD'))
);
CREATE UNIQUE INDEX IF NOT EXISTS lesson_rates_group_date   ON public.lesson_rates (group_id, effective_from)   WHERE group_id IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS lesson_rates_student_date ON public.lesson_rates (student_id, effective_from) WHERE student_id IS NOT NULL;
ALTER TABLE public.lesson_rates ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.lesson_rates FROM anon, authenticated;
