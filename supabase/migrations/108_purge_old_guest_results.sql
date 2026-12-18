-- ============================================================
-- Edugine — Guest live results are kept for 90 days
-- ============================================================
-- live_lesson_results (106) keeps a row per participant per activity.
-- Rows of a signed-in student (student_id set) are kept for good: they feed
-- the student's cabinet and history. Guests (joined with just a name, or a
-- student account that was deleted since) are kept for 90 days for the
-- tutor's lesson history, then removed by a daily pg_cron job (same
-- extension as cleanup-abandoned-sessions, 008).
-- Safe to re-run: cron.schedule with an existing job name updates it.

CREATE OR REPLACE FUNCTION public.purge_old_guest_results()
RETURNS INT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  n INT;
BEGIN
  DELETE FROM live_lesson_results
  WHERE student_id IS NULL
    AND recorded_at < now() - INTERVAL '90 days';
  GET DIAGNOSTICS n = ROW_COUNT;
  RETURN n;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.purge_old_guest_results() FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.purge_old_guest_results() FROM anon, authenticated;

-- Every day at 03:17 UTC.
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_namespace WHERE nspname = 'cron') THEN
    PERFORM cron.schedule('purge-old-guest-results', '17 3 * * *', 'SELECT public.purge_old_guest_results()');
  ELSE
    RAISE NOTICE 'pg_cron is not enabled: purge_old_guest_results() is not scheduled.';
  END IF;
END;
$$;
