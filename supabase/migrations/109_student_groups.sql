-- ============================================================
-- Edugine — Student groups (a tutor's own lists of students)
-- ============================================================
-- A tutor (admin only for now, like session invites 107) keeps named groups
-- of students on /tutor/students and invites a whole group to a live lesson
-- from the waiting room in one click. The waiting room lists only the
-- tutor's own groups and students (trial requests + group members).
--
-- Written only by server code with the service role
-- (lib/actions/student-groups.ts checks the role, the owner and that the
-- student is one they may teach). RLS: the owner reads their groups and
-- members. A group goes with its owner; a member row with the student.
-- Safe to re-run.

CREATE TABLE IF NOT EXISTS student_groups (
  id          UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id    UUID        NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  name        TEXT        NOT NULL CHECK (char_length(name) BETWEEN 1 AND 80),
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS student_groups_owner_idx ON student_groups(owner_id, name);

CREATE TABLE IF NOT EXISTS student_group_members (
  group_id    UUID        NOT NULL REFERENCES student_groups(id) ON DELETE CASCADE,
  student_id  UUID        NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  added_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (group_id, student_id)
);

CREATE INDEX IF NOT EXISTS student_group_members_student_idx ON student_group_members(student_id);

ALTER TABLE student_groups        ENABLE ROW LEVEL SECURITY;
ALTER TABLE student_group_members ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "student_groups_select_owner" ON student_groups;
CREATE POLICY "student_groups_select_owner" ON student_groups
  FOR SELECT USING (owner_id = (SELECT auth.uid()));

DROP POLICY IF EXISTS "student_group_members_select_owner" ON student_group_members;
CREATE POLICY "student_group_members_select_owner" ON student_group_members
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM student_groups g
      WHERE g.id = student_group_members.group_id AND g.owner_id = (SELECT auth.uid())
    )
  );

REVOKE INSERT, UPDATE, DELETE ON student_groups        FROM anon, authenticated;
REVOKE INSERT, UPDATE, DELETE ON student_group_members FROM anon, authenticated;
