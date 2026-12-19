-- 121: learning wishes — a student's «Додати в план навчання» /
-- «Розібрати на пробному уроці» from a topic on their map.
--
-- One row per student + topic (cluster code) while it is open (new /
-- planned); done / dismissed rows stay as history, and the student can ask
-- again. The tutor (or school staff) sees them on the student's page and
-- marks them planned / done / dismissed.
--
-- Reads: the student their own rows (RLS). Staff read and every write go
-- through server code with the service role, after the role check there.
-- Safe to re-run.

CREATE TABLE IF NOT EXISTS learning_wishes (
  id            UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id    UUID        NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  cluster_code  TEXT        NOT NULL REFERENCES map_clusters(code) ON UPDATE CASCADE ON DELETE CASCADE,
  -- 'plan' = «Додати в план навчання» (has a tutor);
  -- 'trial' = «Розібрати на пробному уроці» (no tutor yet).
  source        TEXT        NOT NULL DEFAULT 'plan' CHECK (source IN ('plan', 'trial')),
  status        TEXT        NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'planned', 'done', 'dismissed')),
  handled_by    UUID        REFERENCES profiles(id) ON DELETE SET NULL,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS learning_wishes_student_idx ON learning_wishes(student_id, created_at DESC);
-- At most one open wish per student and topic.
CREATE UNIQUE INDEX IF NOT EXISTS learning_wishes_open_uniq
  ON learning_wishes(student_id, cluster_code) WHERE status IN ('new', 'planned');

ALTER TABLE learning_wishes ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS learning_wishes_own_select ON learning_wishes;
CREATE POLICY learning_wishes_own_select ON learning_wishes
  FOR SELECT TO authenticated
  USING (student_id = auth.uid());

REVOKE ALL ON learning_wishes FROM anon;
REVOKE INSERT, UPDATE, DELETE ON learning_wishes FROM authenticated;
GRANT SELECT ON learning_wishes TO authenticated;
GRANT ALL ON learning_wishes TO service_role;
