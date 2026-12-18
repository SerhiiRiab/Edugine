-- ============================================================
-- Edugine — Live lesson for chosen students (session invites)
-- ============================================================
-- A host invites registered students to a live session from its waiting
-- room. The student sees «Урок іде зараз → Приєднатися» in their cabinet
-- and joins without a code, under their own name; their results link to
-- their account (106, session_participants.user_id).
--
-- One row per session + student. Goes with the session (CASCADE). Written
-- only by server code with the service role (lib/actions/session-invites.ts
-- checks: admin, host of the session, the student is one they may teach).
-- RLS: a student reads their own invites; the host reads their session's.
-- Safe to re-run.

CREATE TABLE IF NOT EXISTS session_invites (
  session_id  UUID        NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,
  student_id  UUID        NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  invited_by  UUID        REFERENCES profiles(id) ON DELETE SET NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (session_id, student_id)
);

CREATE INDEX IF NOT EXISTS session_invites_student_idx ON session_invites(student_id, created_at DESC);

ALTER TABLE session_invites ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "session_invites_select_student" ON session_invites;
CREATE POLICY "session_invites_select_student" ON session_invites
  FOR SELECT USING (student_id = (SELECT auth.uid()));

DROP POLICY IF EXISTS "session_invites_select_host" ON session_invites;
CREATE POLICY "session_invites_select_host" ON session_invites
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM sessions s
      WHERE s.id = session_invites.session_id AND s.host_id = (SELECT auth.uid())
    )
  );

REVOKE INSERT, UPDATE, DELETE ON session_invites FROM anon, authenticated;
