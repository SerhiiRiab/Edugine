-- ============================================================
-- Edugine — Student goals: optional, several at once, plus "other"
-- Run manually in Supabase SQL Editor, after 084. Safe to re-run.
-- ============================================================
-- 084 had one required goal out of four. The /start form now offers eight
-- goals + "other" with free text, any number of them (or none):
--   goals      TEXT[]  codes below
--   goal_note  TEXT    the student's own words when 'other' is picked
-- The single-value goal column from 084 is copied over and dropped.

ALTER TABLE profiles
  ADD COLUMN IF NOT EXISTS goals     TEXT[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS goal_note TEXT;

ALTER TABLE profiles DROP CONSTRAINT IF EXISTS profiles_goals_check;
ALTER TABLE profiles ADD CONSTRAINT profiles_goals_check
  CHECK (goals <@ ARRAY['job', 'relocation', 'exam', 'travel', 'study', 'people', 'content', 'self', 'other']::TEXT[]);

ALTER TABLE profiles DROP CONSTRAINT IF EXISTS profiles_goal_note_length;
ALTER TABLE profiles ADD CONSTRAINT profiles_goal_note_length
  CHECK (goal_note IS NULL OR char_length(goal_note) <= 200);

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'profiles' AND column_name = 'goal'
  ) THEN
    UPDATE profiles SET goals = ARRAY[goal] WHERE goal IS NOT NULL AND goals = '{}';
    ALTER TABLE profiles DROP CONSTRAINT IF EXISTS profiles_goal_check;
    ALTER TABLE profiles DROP COLUMN goal;
  END IF;
END $$;
