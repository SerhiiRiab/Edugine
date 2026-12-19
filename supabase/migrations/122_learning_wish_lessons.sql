-- 122: a learning wish can name a lesson (the lesson sheet on the map:
-- «Додати до плану навчання з викладачем» under a recommended lesson).
--
-- lesson_id NULL = the whole topic (121's button); set = this lesson.
-- One open wish per student + topic without a lesson, and one per student +
-- lesson (a student may want two lessons of the same topic). Safe to re-run.

ALTER TABLE learning_wishes
  ADD COLUMN IF NOT EXISTS lesson_id UUID REFERENCES lessons(id) ON DELETE SET NULL;

DROP INDEX IF EXISTS learning_wishes_open_uniq;
CREATE UNIQUE INDEX IF NOT EXISTS learning_wishes_open_topic_uniq
  ON learning_wishes(student_id, cluster_code)
  WHERE status IN ('new', 'planned') AND lesson_id IS NULL;
CREATE UNIQUE INDEX IF NOT EXISTS learning_wishes_open_lesson_uniq
  ON learning_wishes(student_id, lesson_id)
  WHERE status IN ('new', 'planned') AND lesson_id IS NOT NULL;
