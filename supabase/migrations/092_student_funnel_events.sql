-- ============================================================
-- Edugine — Student funnel events (pilot stage 5d)
-- Run manually in Supabase SQL Editor, after 077 / 079. Safe to re-run.
-- ============================================================
-- The competency-map funnel, logged into product_events (077) like the
-- tutor funnel. Same rules: IDs and type codes only, never anything a
-- student typed; written only by server code; users flagged
-- exclude_from_analytics are skipped by the tracker.
--
--   test_page_viewed    /test/<slug> opened (props: slug, visitor — a random
--                       cookie id, so one person counts once per test)
--   student_registered  the /start form saved (once per student)
--   test_started        a self-paced session created (props: session_id, lesson_id)
--   test_finished       Finish pressed (props: session_id, lesson_id)
--   map_viewed          /student/map opened (once per student)
--   trial_requested     a trial lesson request sent (props: request_id)

ALTER TABLE product_events DROP CONSTRAINT IF EXISTS product_events_event_check;
ALTER TABLE product_events ADD CONSTRAINT product_events_event_check CHECK (event IN (
  'signup',
  'lesson_created',
  'lesson_copied',
  'activity_added',
  'session_started',
  'student_joined',
  'session_with_students',
  'share_link_copied',
  'dashboard_viewed',
  'session_start_failed',
  'student_join_failed',
  'test_page_viewed',
  'student_registered',
  'test_started',
  'test_finished',
  'map_viewed',
  'trial_requested'
));

-- Once-only events: the tracker treats a unique violation as "already logged".
CREATE UNIQUE INDEX IF NOT EXISTS product_events_test_page_viewed_once
  ON product_events((props ->> 'visitor'), (props ->> 'slug')) WHERE event = 'test_page_viewed';
CREATE UNIQUE INDEX IF NOT EXISTS product_events_student_registered_once
  ON product_events(user_id) WHERE event = 'student_registered';
CREATE UNIQUE INDEX IF NOT EXISTS product_events_test_started_once
  ON product_events((props ->> 'session_id')) WHERE event = 'test_started';
CREATE UNIQUE INDEX IF NOT EXISTS product_events_test_finished_once
  ON product_events((props ->> 'session_id')) WHERE event = 'test_finished';
CREATE UNIQUE INDEX IF NOT EXISTS product_events_map_viewed_once
  ON product_events(user_id) WHERE event = 'map_viewed';
CREATE UNIQUE INDEX IF NOT EXISTS product_events_trial_requested_once
  ON product_events((props ->> 'request_id')) WHERE event = 'trial_requested';
