-- 142_listening_category.sql
-- Listening exercises get their own group, «Listening», instead of
-- «Knowledge Check» (owner, 2026-12-25: too many there). The catalogue and
-- the new-activity form read the group from these rows. Run after 141.
-- Safe to re-run.

UPDATE mechanics
   SET skill_category = 'listening', skill_categories = ARRAY['listening']
 WHERE id IN ('listen_type', 'listen_quiz', 'listen_choose', 'listen_match');
