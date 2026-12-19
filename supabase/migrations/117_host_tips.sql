-- 117: live lesson tips for the host (lib/host-tips.ts).
-- A short card over the host panel when an activity starts. Each host can
-- switch them all off or hide single tips for good; both are their own
-- settings, written by lib/actions/host-tips.ts (own profile only, keys
-- checked against HOST_TIPS, at most 100).
-- Safe to re-run.

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS host_tips_off boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS host_tips_hidden text[] NOT NULL DEFAULT '{}';

ALTER TABLE public.profiles DROP CONSTRAINT IF EXISTS profiles_host_tips_hidden_max;
ALTER TABLE public.profiles
  ADD CONSTRAINT profiles_host_tips_hidden_max
  CHECK (cardinality(host_tips_hidden) <= 100);

-- 086 hides profiles.email with column privileges: new columns are
-- unreadable from the browser until granted.
SELECT regrant_profiles_select();
