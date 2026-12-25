-- 150_group_company.sql
-- A company has groups and / or individual students (owner, 2026-12-25): a
-- group gets a company here; a student learning one to one keeps
-- profiles.company_id (149). Members of a company's group count for it.
-- Set by coordinators / admins on /school/groups and the company's page
-- (service role). Run after 149. Safe to re-run.

ALTER TABLE public.student_groups ADD COLUMN IF NOT EXISTS company_id UUID REFERENCES public.companies(id) ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS student_groups_company_id ON public.student_groups (company_id) WHERE company_id IS NOT NULL;
