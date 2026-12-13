-- ============================================================
-- Edugine — Trial lesson requests (pilot stage 5b)
-- Run manually in Supabase SQL Editor, after 089. Safe to re-run.
-- ============================================================
-- A student asks for a free trial lesson from their map: how to reach them,
-- when suits them, an optional note. The coordinator works through the
-- requests in /school (status, who handles it, a private note).
-- One open request per student (new / contacted / scheduled); a new one can
-- be made after the previous is done or cancelled.
-- Writes go through server code with the service role (no write policies).

CREATE TABLE IF NOT EXISTS trial_requests (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id       UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  contact_method   TEXT NOT NULL CHECK (contact_method IN ('telegram', 'viber', 'whatsapp', 'phone', 'email')),
  contact          TEXT NOT NULL CHECK (char_length(contact) BETWEEN 1 AND 200),
  -- any of: morning, afternoon, evening, weekend
  preferred_times  TEXT[] NOT NULL DEFAULT '{}',
  note             TEXT CHECK (note IS NULL OR char_length(note) <= 1000),
  -- the three next steps shown to the student when they asked (cluster codes)
  next_steps       TEXT[] NOT NULL DEFAULT '{}',
  status           TEXT NOT NULL DEFAULT 'new'
                   CHECK (status IN ('new', 'contacted', 'scheduled', 'done', 'cancelled')),
  scheduled_at     TIMESTAMPTZ,
  handled_by       UUID REFERENCES profiles(id) ON DELETE SET NULL,
  staff_note       TEXT CHECK (staff_note IS NULL OR char_length(staff_note) <= 2000),
  created_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at       TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS trial_requests_one_open_idx
  ON trial_requests(student_id) WHERE status IN ('new', 'contacted', 'scheduled');
CREATE INDEX IF NOT EXISTS trial_requests_status_idx ON trial_requests(status, created_at DESC);

ALTER TABLE trial_requests ENABLE ROW LEVEL SECURITY;

-- Coordinators and admins read everything. Students get no policy: their
-- pages read their own request through server code, so staff_note never
-- reaches the browser. The old student policy is dropped if it exists.
DROP POLICY IF EXISTS "trial_requests_read_own" ON trial_requests;

DROP POLICY IF EXISTS "trial_requests_read_coordinator" ON trial_requests;
CREATE POLICY "trial_requests_read_coordinator" ON trial_requests
  FOR SELECT USING ((select public.is_coordinator()));
