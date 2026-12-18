-- ============================================================
-- Edugine — Student groups become school groups with a tutor
-- ============================================================
-- A coordinator or an admin creates groups on /school/groups, puts students
-- in them and names the group's tutor. Tutors don't edit groups: they see
-- their own (tutor_id) on /tutor/students and invite a whole group to a live
-- lesson from the waiting room (107). A group's members count as that
-- tutor's students, like a trial request naming them (093).
--
-- Written only by server code with the service role
-- (lib/actions/student-groups.ts: coordinator / admin only). RLS: the
-- group's tutor reads it and its members; staff pages read with the service
-- role. Runs after 109 (groups owned by a tutor, owner_id), which it turns
-- into tutor_id; also works if 109 was never run. Safe to re-run.

CREATE TABLE IF NOT EXISTS student_groups (
  id          UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  name        TEXT        NOT NULL CHECK (char_length(name) BETWEEN 1 AND 80),
  tutor_id    UUID        REFERENCES profiles(id) ON DELETE SET NULL,
  created_by  UUID        REFERENCES profiles(id) ON DELETE SET NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE student_groups ADD COLUMN IF NOT EXISTS tutor_id   UUID REFERENCES profiles(id) ON DELETE SET NULL;
ALTER TABLE student_groups ADD COLUMN IF NOT EXISTS created_by UUID REFERENCES profiles(id) ON DELETE SET NULL;

-- 109: owner_id → tutor_id (and created_by), then drop it.
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'student_groups' AND column_name = 'owner_id'
  ) THEN
    DROP POLICY IF EXISTS "student_group_members_select_owner" ON student_group_members;
    DROP POLICY IF EXISTS "student_groups_select_owner" ON student_groups;
    UPDATE student_groups SET tutor_id = COALESCE(tutor_id, owner_id), created_by = COALESCE(created_by, owner_id);
    DROP INDEX IF EXISTS student_groups_owner_idx;
    ALTER TABLE student_groups DROP COLUMN owner_id;
  END IF;
END;
$$;

CREATE INDEX IF NOT EXISTS student_groups_tutor_idx ON student_groups(tutor_id, name);

CREATE TABLE IF NOT EXISTS student_group_members (
  group_id    UUID        NOT NULL REFERENCES student_groups(id) ON DELETE CASCADE,
  student_id  UUID        NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  added_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (group_id, student_id)
);

CREATE INDEX IF NOT EXISTS student_group_members_student_idx ON student_group_members(student_id);

ALTER TABLE student_groups        ENABLE ROW LEVEL SECURITY;
ALTER TABLE student_group_members ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "student_groups_select_tutor" ON student_groups;
CREATE POLICY "student_groups_select_tutor" ON student_groups
  FOR SELECT USING (tutor_id = (SELECT auth.uid()));

DROP POLICY IF EXISTS "student_group_members_select_tutor" ON student_group_members;
CREATE POLICY "student_group_members_select_tutor" ON student_group_members
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM student_groups g
      WHERE g.id = student_group_members.group_id AND g.tutor_id = (SELECT auth.uid())
    )
  );

REVOKE INSERT, UPDATE, DELETE ON student_groups        FROM anon, authenticated;
REVOKE INSERT, UPDATE, DELETE ON student_group_members FROM anon, authenticated;
