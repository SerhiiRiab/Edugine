-- ============================================================
-- Edugine — Tutor on a trial request (pilot stage 6)
-- Run manually in Supabase SQL Editor, after 091. Safe to re-run.
-- ============================================================
-- The coordinator picks who teaches the trial lesson. That tutor sees the
-- student in /tutor/students: the map, the request, and the lesson form
-- (speaking F1–F5, corrections → student_*_states + student_map_history
-- with source 'lesson' / 'tutor'). Server code checks the assignment and
-- writes with the service role, so no new policies are needed.

ALTER TABLE trial_requests
  ADD COLUMN IF NOT EXISTS tutor_id UUID REFERENCES profiles(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS trial_requests_tutor_idx ON trial_requests(tutor_id, created_at DESC);
