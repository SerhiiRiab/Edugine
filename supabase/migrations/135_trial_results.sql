-- ============================================================
-- Edugine — Result after the trial lesson + packages (stage 4б / 4в)
-- Run manually in Supabase SQL Editor, after 134. Safe to re-run.
-- ============================================================
-- After the trial lesson the tutor (or a coordinator) sends the student a
-- result: level, up to 3 gaps (map topics), a recommended school program
-- and a package. The student opens it in their cabinet and presses
-- «Записатися» or «Хочу дзвінок»; the school sees who opened it and what
-- they pressed. Packages are set by an admin (name, lessons, price text).
-- Both tables: service role only (server code checks roles).

CREATE TABLE IF NOT EXISTS public.school_packages (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name         TEXT NOT NULL CHECK (length(name) BETWEEN 1 AND 80),
  lessons      INT CHECK (lessons IS NULL OR lessons BETWEEN 1 AND 500),
  price        TEXT CHECK (price IS NULL OR length(price) <= 80),
  description  TEXT CHECK (description IS NULL OR length(description) <= 500),
  active       BOOLEAN NOT NULL DEFAULT true,
  position     INT NOT NULL DEFAULT 0,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.school_packages ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.school_packages FROM anon, authenticated;

CREATE TABLE IF NOT EXISTS public.trial_results (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id        UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  trial_request_id  UUID REFERENCES public.trial_requests(id) ON DELETE SET NULL,
  created_by        UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  level             TEXT CHECK (level IS NULL OR level IN ('A1', 'A2', 'B1', 'B2', 'C1', 'C2')),
  gaps              TEXT[] NOT NULL DEFAULT '{}' CHECK (cardinality(gaps) <= 3),
  program_id        UUID REFERENCES public.programs(id) ON DELETE SET NULL,
  package_id        UUID REFERENCES public.school_packages(id) ON DELETE SET NULL,
  sent_at           TIMESTAMPTZ NOT NULL DEFAULT now(),
  first_viewed_at   TIMESTAMPTZ,
  last_viewed_at    TIMESTAMPTZ,
  views             INT NOT NULL DEFAULT 0,
  response          TEXT CHECK (response IS NULL OR response IN ('enroll', 'call')),
  responded_at      TIMESTAMPTZ,
  handled_at        TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS trial_results_student_idx ON public.trial_results (student_id, sent_at DESC);
CREATE INDEX IF NOT EXISTS trial_results_sent_idx ON public.trial_results (sent_at DESC);
ALTER TABLE public.trial_results ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.trial_results FROM anon, authenticated;
