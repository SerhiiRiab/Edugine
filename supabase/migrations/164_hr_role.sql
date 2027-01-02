-- 164: the company HR role (stage 16, owner 2027-01-02). An HR person of a
-- corporate client signs in to their own cabinet (/hr) with reports on the
-- company's employees: attendance, homework, level, skills closed. Their
-- company is profiles.company_id (149). They are invited from the
-- company's card by a coordinator / admin (service role), never through
-- set_user_role(), and read nothing directly: every page reads with the
-- service role after checking the role and the company.

ALTER TABLE public.profiles DROP CONSTRAINT IF EXISTS profiles_role_check;
ALTER TABLE public.profiles ADD CONSTRAINT profiles_role_check
  CHECK (role IN ('student', 'tutor', 'coordinator', 'admin', 'hr'));

CREATE INDEX IF NOT EXISTS profiles_hr_company_idx ON public.profiles (company_id) WHERE role = 'hr';
