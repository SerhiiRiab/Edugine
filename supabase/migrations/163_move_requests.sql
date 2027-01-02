-- 163: requests to move one timetable lesson (stage 15є, owner 2027-01-02).
-- A student of the lesson or its teacher asks to move one date of a slot;
-- the coordinator sees it in «Today» and marks the lesson «Moved»
-- (schedule_lessons.cancelled, 146) and / or adds a one-off make-up lesson,
-- or declines. Service role only (server actions check who is asking).

CREATE TABLE IF NOT EXISTS public.move_requests (
  id            UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  slot_id       UUID        NOT NULL REFERENCES public.schedule_slots(id) ON DELETE CASCADE,
  occurs_on     DATE        NOT NULL,
  requested_by  UUID        NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  by_role       TEXT        NOT NULL CHECK (by_role IN ('student', 'teacher')),
  reason        TEXT        CHECK (reason IS NULL OR char_length(reason) <= 500),
  wish          TEXT        CHECK (wish IS NULL OR char_length(wish) <= 200),
  status        TEXT        NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'moved', 'declined')),
  handled_by    UUID        REFERENCES public.profiles(id) ON DELETE SET NULL,
  handled_at    TIMESTAMPTZ,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- One open request per person per lesson date.
CREATE UNIQUE INDEX IF NOT EXISTS move_requests_one_open
  ON public.move_requests (slot_id, occurs_on, requested_by) WHERE status = 'new';
CREATE INDEX IF NOT EXISTS move_requests_status_idx ON public.move_requests (status, created_at DESC);
CREATE INDEX IF NOT EXISTS move_requests_requester_idx ON public.move_requests (requested_by, occurs_on);

ALTER TABLE public.move_requests ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.move_requests FROM anon, authenticated;
