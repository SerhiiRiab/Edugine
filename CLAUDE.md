# Edugine — notes for Claude sessions

Live interactive English lessons + a knowledge map for every student
(Next.js 15 App Router + TypeScript, Tailwind, Supabase DB/Auth/Realtime,
Vercel), built for the school **EnGlobal**. Positioning (owner, 2026-12-19):
students — «Англійська за картою знань» (`/`, Ukrainian); teachers — live
interactive lessons (`/teachers`, English). The owner's product description:
`docs/content/product-description.md`. Public **competency-map test** as
the entry point for students.
**One name now: EnGlobal** (owner, 2027-01-02): Edugine is no longer named
anywhere people or Google see it — titles, link previews, JSON-LD
(`EducationalOrganization`), auth / `/play` / `/invite` / 404 / tutor
sidebar (EnGlobal wordmark or mark), the teacher letter, the favicon
(`ENGLOBAL_ICONS` in the root layout). SEO copy in `lib/seo/school.ts`
(«EnGlobal — онлайн-школа англійської мови», Ukrainian description and
keywords, `og-englobal.jpg`); the sitemap lists only `/`. Teacher pages
(`/teachers`, Public Lessons and `/lessons/*`, Teaching Lab, Blog) stay
reachable by link but are noindex (their own `layout.tsx`) and gone from
the header nav and the landing. The domain stays edugine.app; code names
(`EdugineMark`, the «Edugine Labs» CMS section) are internal. The notes
below about two brands are history.
**Two names** (owner, 2026-12-19, superseded 2027-01-02): students see the school, **EnGlobal**
(exact spelling; `SCHOOL_NAME` in `lib/copy/positioning.ts`) — the landing
`/` (`SiteHeader brand={SCHOOL_NAME}`, footer «уроки проходять на
платформі Edugine»), its link preview, `/start`, `/start/login`,
`/test/<slug>`, `/student`. **Edugine** is the platform: `/teachers`, the
tutor / school cabinets, live lessons `/play` (students of independent
tutors join there too), auth pages, other public pages. The domain stays
edugine.app. **Absolute URLs use `https://www.edugine.app`** (canonical,
og:image, sitemap, share links): the bare domain 308-redirects to www, and
some messengers don't follow a redirect for the preview image.
**Google** (2026-12-19): the site name in results comes from the WebSite
JSON-LD in `app/layout.tsx` — `name: SCHOOL_NAME` (EnGlobal),
`alternateName: Edugine`; Organization likewise. `<html lang>`: `uk` on
student pages (`/`, `/start`, `/student`, `/test`), `en` elsewhere —
`pageLang` / `UK_PATH_SOURCE` (`lib/seo/page-lang.ts`, tested), set by an
inline head script on first load and `HtmlLang` after client navigations
(the layout stays static: no `headers()`). Google itself reads the language
from the text, but browsers (translate prompt) and screen readers use it.

## Working agreements
- **What to do next comes from `docs/plan-improvements.md`** (the owner's
  «План покращень Edugine», copied 2026-12-18; the live version is in
  Claude Duet): take the next stage in its order, one at a time, on the
  owner's word. Edugine is built for the englobal school (owner's decision,
  2026-12-18), not for independent tutors.
- Work in stages; after each stage: app still works, push a branch, open a PR,
  summarise in Ukrainian what changed and which migrations to apply.
- **Never apply migrations to Supabase yourself.** The owner copies them into
  the Supabase SQL Editor by hand. Always paste the full SQL of every new
  migration in the chat too, ready to copy.
- **Migrations to run go in run order, top to bottom** (owner's rule,
  2026-12-18): the owner runs them as they read. One block per migration,
  only its final version; list every pending one in the order to run, with
  what to merge after each. If a migration was revised after being pasted,
  paste the whole new version and say plainly that the old one must not be
  run.
- Don't push new commits to a PR the owner may already be merging without
  saying so; prefer a new PR for follow-ups.
- **Every lesson carries competency-map codes** (owner's rule): new lessons
  are built with them, existing ones get them added (B1 first). They live in
  `lessons.map_codes` (094: `G11` / `G11.3`, validated against the map, max 15),
  edited **by admins only** in the lesson editor's **Map codes** block (hidden
  for everyone else; `canManageMapCodes`, also checked in the action)
  (`components/tutor/lesson-map-codes.tsx`, `updateLessonMapCodes`, pure
  `lib/map/lesson-codes.ts`) — **not tags**: tags are public (public lessons,
  cards, preview), map codes are shown nowhere else. Hidden in the database
  too (103): anon / authenticated can't read or write `lessons.map_codes`
  (column privileges), so server code reads and writes them with the
  service role, admins only. Copied on duplication only when an admin copies.
  Guide + code list for authors: `docs/lesson-codes.md` (regenerate the list
  when `nodes.csv` changes).
  **Map coverage** (plan К5, admins only): `/school/map-coverage` («Map
  coverage» in the school header) — skills with a lesson per level, lessons
  without map codes (link to the editor), skills no lesson covers. Pure
  `lib/map/coverage.ts` (tested; a node counts when a lesson names it or its
  cluster), loader `coverage-server.ts` (service role; lessons of admins,
  coordinators and Englobal tutors; student tests and copies — `is_copy`, owner's rule:
  copies get no codes — left out). The import /
  `PUT /api/lessons/<id>` warns an admin key when a lesson ends up with no
  codes (`NO_MAP_CODES_WARNING`); it doesn't refuse.
- `npm run build` runs in the pre-push hook. `npm test` runs vitest
  (not in the hook).

## When Claude writes lessons or exercises (owner's rule, 2026-12-14)
Applies to any lesson content you draft for Edugine — a lesson plan, a bulk
import text, a self-test, items for the bank — not only to the platform code.
- **Start from the map, not from the topic.** Before writing, pick the 1–4
  skills the lesson really trains from the code list in
  `docs/lesson-codes.md` (generated from `docs/karta/nodes.csv`; node level
  A2 / B1 / B1+ / B2 — match the lesson's level).
- Put the codes at the top of what you hand over, ready to paste into the
  lesson's **Map codes** field (never into Tags — tags are public): `G11`,
  `G11.3` (node code when the lesson is about one skill, cluster code when it
  is broad; max 15).
- Every exercise should practise one of those skills; say which, per
  activity, in your notes to the author (not in the student-visible text).
  Don't put `{@G11.3}` into bulk-import lines yet — the parser doesn't support
  it (`docs/karta/plan-learning-loop.md`). `{A7 G3}` is only for test-bank
  items that exist in `map_items`.
- **Every scored activity gets its own map code** (owner, 2026-12-20: Claude
  writes the lessons and the codes): right after saving a lesson, set one
  code per scored activity (`PRACTICE_KIND`: Fill the Gap, Correct the
  Mistake, Sentence Builder, Word Choice, Find the Mistake, Speed Match,
  True/False, Swipe Battle, Multiple Choice, Word Bank, Sorting, Translate It, Label It, Complete the Chat, Dialogue Path, Odd One Out, Word Formation, Rephrase, Listen & Type, Listening Quiz, Listen & Choose, Listen & Match) with
  `PUT /api/lessons/<id>/activity-codes` (dry run, then save, re-read) —
  the import doesn't take them. Only these activities move a student's map,
  so an uncoded one is lost evidence. A node code when the activity trains
  one skill, the cluster code when it mixes skills of one topic; never
  F / W. No code for trivia / opinion quizzes, mixed review of several
  topics, or a topic with no node — say «чекає коду» and name the missing
  skill. Write exercises so each scored one trains one skill: then it can
  carry a code. Copies (`is_copy`) get none.
  **New nodes only when they are worth it** (owner, 2026-12-20): a missing
  node is not a reason to add one. Propose a node (to the owner, never add
  it yourself) only when it is a real, checkable can-do a student needs
  (not a topic word list like «crime vocabulary» for one lesson), several
  lessons train or will train it, it doesn't overlap an existing node, and
  it fits a level. Gather such gaps and propose them together, with the
  lessons that would use them.
- **Content docs** (owner's, copied 2026-12-15) in `docs/content/`: the B1
  program «Life Happens in English: B1» (`b1-program.md`, 43 lessons, map
  codes per lesson, status), the image style guide v7
  (`visual-style-guide.md`) and the new mechanics (`new-mechanics.md`).
  Read them before writing a lesson or an image prompt; update the program's
  status table when a lesson is added.
- **A lesson for every map node** (owner, 2026-12-19, plan К5): the list of
  nodes no lesson covers yet and the order to close them is
  `docs/content/lessons-for-nodes.md` (136 / 200 covered on 2026-12-19).
  Pick new lessons from it; mark a node ✅ once a lesson with its code is
  saved, and recount over the API.
- **Student pitch with every lesson** (owner, 2026-12-19: «при розробці
  уроків також відразу пиши»): every lesson you write or save carries
  `student_pitch` `{ "uk": "…" }` (123, import / `PUT /api/lessons/<id>`,
  ≤ 300 chars): 1–2 Ukrainian sentences about the lesson's situation and
  what the student will be able to do. **Write like a person, not a
  template** (owner, 2026-12-19): the way a teacher would tell a friend
  about the lesson — vary the shape from lesson to lesson (no fixed «Після
  уроку ви…», no colon openers, no lists of three, no slogans like «кожне
  слово важить»). No grammar terms, no «A practical… / Ideal for…», no SEO;
  the English `description` stays for Google and teachers.
  Shown in the lesson sheet on the student's map (`studentBlurb`,
  `lib/lesson-pitch.ts`: the pitch, else the description's story sentences).
- **Set D for every skill** (owner, 2026-12-19, plan К6): every map node the
  test can check gets «Перевірити» items (set D, `bank.md`, the Topic Check
  lesson via test-append + a map_items migration like 124), including any
  node added to `nodes.csv` later — write them with the node. Speaking /
  writing nodes (F, W) don't need them. Order of the remaining waves: plan
  К6.
- **The right option must not be the longest** (owner, 2026-12-29): in
  every exercise with options (Multiple Choice, Word Choice, Complete the
  Chat, Dialogue Path, Listening Quiz, Listen & Choose) make wrong options
  as long or longer about as often as not — a long, polite wrong reply, a
  short right one. The import / `PUT` warns when the right one is the only
  longest in ≥ 60 % of an activity's questions (≥ 3 questions;
  `lengthBiasWarning`, `lib/mechanics/answer-length.ts`, tested): fix it
  before saving.
- **Existing lessons:** when you touch or review one, propose its map codes
  too (B1 first, then A2, B2).
- No fitting code (A1, C1–C2, Business English, a skill not on the map):
  never invent one — say «чекає коду» and name the missing skill.
- **Characters students play are gender-neutral** (owner's rule,
  2026-12-15): in Roleplay Quest, Hidden Role and Mission Briefing (and any
  simulation) any student can get any role, so role names are unisex (Alex,
  Sam, Robin, Jordan, Taylor, Kim, Noa, Ari, Sasha, Jamie, Morgan, Drew, Lee,
  Sky…; no Anna/Tom/Max) and the lesson refers to them as they / their / the
  name — in the role cards, events, readings, jigsaw texts and exercises
  about them. No gendered labels (Mum of Three → Parent of Three) and no
  plot that depends on a role's gender. Background characters nobody plays
  (a thief, a neighbour, a real person) and plain grammar sentences can keep
  he / she. Existing lessons were converted on 2026-12-15 through the set
  API.

## Public pages (landing, public lessons, lesson pages, blog, Teaching Lab)
- One header everywhere: `components/marketing/site-header.tsx` (`SiteHeader`:
  logo `EdugineMark`, or the `EnGlobalWordmark` alone for the school brand, «For teachers», Public Lessons, Blog, Teaching Lab);
  one sign-up label: `SIGNUP_CTA` («Sign up free», `lib/copy/positioning.ts`).
- Lesson pages (`/lessons/<slug>`, share links) hide answers from everyone
  but the owner (`hideAnswers` in `components/lessons/mechanic-preview`,
  server-rendered, so keys never reach the browser); the lesson title is the
  only h1. Modes are shown as `effectiveMode()`
  (`lib/mechanics/activity-mode-capabilities.ts`, also `allowedModes`).
- Tags are public: cleaned by `lib/lesson-tags.ts` (no «#», no end
  punctuation, split on commas, lowercase, max 15 × 30).
- Teaching Lab mechanic pages come from `lib/teaching-lab/mechanics-data.ts`
  — add an entry for every new mechanic.
- A Reading / Video block (`content_block`) has one item: always read it
  with `primaryContentBlockItem()` (`lib/mechanics/content-block/display-type.ts`;
  lowest position with content), never `items[0]` (099 removed extra items).

## Migrations
- Plain numbered SQL files in `supabase/migrations/NNN_name.sql` (no Supabase
  CLI config). Next number = highest + 1.
- Must be idempotent (`IF NOT EXISTS`, `DROP POLICY IF EXISTS`, `CREATE OR
  REPLACE`) and safe to re-run.
- Code that reads new columns must only be merged after its migration ran —
  say so in the PR.
- `profiles.email` is hidden from anon/authenticated with column privileges
  (086). **Any migration that adds a column to `profiles` must end with
  `SELECT regrant_profiles_select();`**, otherwise the new column is
  unreadable from the browser. Server code reads emails with the service role.
- Same for `lessons` (103, hides `map_codes`): **a migration that adds a
  column to `lessons` must end with `SELECT regrant_lessons_columns();`**,
  otherwise the browser can't read or write it (inserts that send it fail).

## Roles and cabinets (084)
`profiles.role`: `student | tutor | coordinator | admin`
(`profiles.id` = `auth.users.id`; there is no separate user_id).

| Role | Lands on | Can open |
|---|---|---|
| student | `/student` | `/student`, `/test/*`, own self-test session in `/play/*` |
| tutor | `/tutor/dashboard` | `/tutor/*` (unchanged tutor product) |
| coordinator | `/school` | `/school`, `/tutor/*` |
| admin | `/school` | everything; `/admin`, `/studio` still gated by the owner email |

- Role checks happen server-side in each cabinet layout
  (`lib/auth/current-profile.ts` → `requireRole`), helpers in
  `lib/auth/roles.ts`. `/go` routes a signed-in user to their cabinet.
- Role changes only via the DB function `set_user_role()`: admin → anyone
  (not their own admin role); coordinator → anyone except an admin, never to
  admin. Users can't change their own role (trigger).
- Don't show UI for things a role can't use.
- **Sign-up is closed** (owner, 2027-01-02): `/signup` redirects to
  `/login` (keeps `?redirect=`), no «Sign up» links anywhere; teachers are
  added by the school («Add teacher»), students register via `/start`. A
  tutor account not marked Englobal gets no cabinet: the tutor layout sends
  it to `/no-access` («This account has no access», Sign out). Old tutor
  accounts still exist (and Supabase sign-up itself is still open), so the
  tutor role is still not trusted (owner's rule, 2026-12-15): new staff features — API keys, imports,
  anything that writes in bulk, touches other accounts or the map/tests —
  are **admin only** by default (a `can…` helper in `lib/auth/roles.ts`,
  checked in the UI and again in the action / route). Open a feature to
  tutors or coordinators only when the owner asks.
- The map's name for students is **My English Map** — in headings only
  (`/student/map` h1 + Ukrainian subtitle, the `/student` card, tab titles;
  `/start` invites with «Build your English Map»). In sentences and buttons it
  stays «карта» («Відкрити карту», «Повернутися до карти»).
- **Words for the parts of a lesson** (owner, 2026-12-27): English UI says
  **activity**. Ukrainian text says **«вправа»** for one with right answers
  (Fill the Gap, Sorting, listening…) and **«завдання»** for any part of a
  lesson, scored or not (discussion, roleplay, reading); never
  «активність» (a calque).
- Language: **student-facing screens in Ukrainian** (`/start`, `/student`,
  `/test`, self-test player chrome); **the school cabinet `/school` and the
  HR cabinet `/hr` in Ukrainian too** (owner, 2027-01-02: «кабінет
  координатора зроби українською»; `pageLang` gives them `lang="uk"`):
  Ukrainian labels next to the English ones where a module is shared
  (`ROLE_LABELS_UK`, `STUDENT_STATUS_LABELS_UK`, trial `STATUS_LABELS_UK`,
  `WEEKDAYS_UK`, `ukTarget`, `lengthLabelUk`; `MoveLesson lang="uk"`),
  counts through `ukCount` (`lib/ui/plural-uk.ts`: 1 студент, 3 студенти,
  5 студентів), dates `uk-UA`. The tutor cabinet, live lessons and the
  teachers' letter stay English. «Individuals» = «Індивідуали» (people who
  learn one to one, not «individual lessons»).

## Englobal tutors (113)
- Anyone can sign up as a tutor, so an **admin** marks the school's own
  tutors: `profiles.school_tutor` (only via `set_school_tutor()`, admin only;
  a trigger keeps the old value for end-user roles). Checkbox «Englobal» in
  the Users table on `/school` (admins only; others see a badge), filters
  «Englobal tutors» / «Other tutors». **Tutors not marked are listed for
  admins only** — coordinators don't see them in Users (owner's rule,
  2026-12-18). `canManageSchoolTutors`,
  `isSchoolStaff(role, school_tutor)` = coordinator / admin always, a tutor
  only when marked.
- The tutor pickers of trial requests and groups list only school staff
  (`staffList(keep)` in `lib/tutor/access.ts`; a tutor already assigned there
  stays listed as «(not Englobal)», so an old assignment isn't lost);
  `updateTrialRequest` / `createStudentGroup` / `setGroupTutor` check it again
  (`isSchoolStaffId`). Other tutors keep the ordinary tutor product.
- **School programs shared with Englobal tutors (114), read-only.**
  Coordinators and admins (`canShareSchoolPrograms`) share **their own**
  programs with chosen Englobal tutors on the program's own page
  (owner, 2026-12-25), seen two ways: **Teacher programs**
  (`/school/programs`, in Coordination; `components/school/teacher-programs.tsx`)
  — every Englobal teacher (search by name / email, filter with / without
  programs) with the programs of mine they have, «Give a program…» / ✕; and
  per program the «Teachers» block
  on `/tutor/programs/<id>` (`components/tutor/program-teachers.tsx`,
  `lib/actions/program-shares.ts`, which refuses others' programs; rows in
  `program_shares`, service-role writes; a tutor reads only own rows), and
  «N teachers / Not shared» on each card of My Programs
  (`loadProgramShares`). The tutor sees it under «Shared by
  the school» on `/tutor/programs` (read-only view on `/tutor/programs/<id>`:
  lessons, Preview, Launch) and its lessons under «From school programs» on
  `/tutor/lessons` (`components/tutor/shared-programs.tsx`, loaders
  `lib/programs/shared.ts`). `createLessonSession` lets them launch a shared
  lesson (`isLessonSharedWith`); the session is theirs, the lesson stays the
  school's. The DB adds only SELECT policies (`my_shared_program_ids` /
  `_lesson_ids` / `_set_ids`, SECURITY DEFINER) on programs, program_lessons,
  program_modules, lessons, lesson_activities, content_sets, content_items —
  writes stay owner-only. A share counts only while the tutor is still the
  school's: unmarking them in Users hides everything at once.
  **Coordinators / admins see every school program** (157, owner
  2026-12-28): `sharedProgramIds` (and `my_shared_program_ids()` in the DB)
  also return, for a coordinator / admin, every program owned by another
  coordinator / admin — «School programs» on `/tutor/programs` (with the
  author), the same read-only view, Preview and Launch; no share needed.
  Only the author edits.

## Student self-registration (stage 1)
`/start` (or `/test/<slug>`): name + email + consent →
`supabase.auth.signInAnonymously()` (trigger makes a `student` profile) →
`registerStudent` server action → `updateUser({ email })` sends the
"Change Email Address" mail = the link back from another device →
`/student/goals` (optional goals, `profiles.goals[]` + `goal_note`, 085) → on.
`/start/login`: **a one-time code by email** (default) or **a password**.
The code: `signInWithOtp` (the letter carries `{{ .Token }}` and the link;
Supabase template «Magic Link»), typed in `EmailCodeStep`
(`components/student/email-code-step.tsx`, `verifyOtp` type `email`) — works
on any device, unlike the link. Also used when `/start` finds the email
already registered. Password: optional, set on `/student`
(`SetPasswordCard`, `updateUser({ password, data: { has_password } })`,
shown only once the email is confirmed); sign-in with
`signInWithPassword`; a forgotten password = the code.
/start/login opens on the tab this device used last (`lib/auth/login-method.ts`,
localStorage; 'password' also right after setting one), else «Код на email».
**One account per email**: before anything is created, `/start` calls
`prepareEmailSignIn`; if the email already has a profile (another device, a
second try) no anonymous user is made — a sign-in link goes to that account
(its pending email is confirmed on the auth user first, so the link reaches
it; a student account whose email is set but unconfirmed is confirmed too,
so Supabase sends «Magic Link» with the code, never «Confirm signup» — that
template stays link-only for tutor sign-ups). `registerStudent` refuses an email that belongs to another profile.
Supabase needs: anonymous sign-ins on, custom SMTP (Resend), redirect URLs.

**Students added by the school (stage 1a, 132):** a coordinator / admin
presses «Add student» on `/school/students` (name + email;
`components/school/add-student.tsx` → `addStudentByStaff` in
`lib/actions/school-students.ts`, role checked on the server, can only make
students). Pure rules `lib/school/add-student-core.ts` (tested): an email
that is already a student's → «Already a student» + their card, a staff
account's → refused, role untouched; new → `auth.admin.createUser`
(email confirmed, no password) + the profile set to `student`,
`signup_source = 'school'`, `added_by`, `added_at` (the auth user is deleted
if the profile write fails). The invitation (Ukrainian, from EnGlobal,
Resend, `INVITE_FROM_EMAIL` else `CONTACT_FROM_EMAIL`, the address only —
the name is always «EnGlobal») links to `/start/login?email=…` (fills the
field in, sends nothing; no token, no password); the student signs in with
the code. **One click from the letter** (owner, 2026-12-24): the letter's
button is `/start/invite?token_hash=…&email=…` (a one-time token from
`auth.admin.generateLink({ type: 'magiclink' })`, which sends nothing
itself; `inviteSignInLink`); the page (`components/student/invite-sign-in.tsx`)
runs `verifyOtp({ token_hash, type: 'email' })` in the browser (JS, so mail
scanners that only fetch it don't use it up) → `/go`; an old / used link →
the code form with the email filled in. The token is only in the student's
letter, never in the messenger text staff see. If generateLink fails the
letter links to the code page. Not `inviteUserByEmail`: its link carries a hash token our
`/api/auth/callback` (`?code=`) can't read. If the letter didn't go, the
coordinator gets the same text to copy into a messenger. `invite_sent_at`
after a letter went; «Send invitation again» (any student, once per 2
minutes) in the list row and on the card. The list's «Added by» column and
the card show «Invited, not signed in yet» / «Signed in <date>»
(`last_sign_in_at`, one `listUsers` walk per page, `loadLastSignIns`). The
three columns are hidden from anon / authenticated like `profiles.email`
(132 redefines `regrant_profiles_select()` to leave them out) and guarded by
`protect_profile_school_added`.

**Main tutor and status (stage 1b, 133):** on `/school/students/<id>`
«Tutor and status» (`components/school/student-assignment.tsx` →
`setStudentTutor` / `setStudentStatus` in `lib/actions/student-assignment.ts`,
coordinator / admin only, checked on the server; the tutor must be school
staff, `isSchoolStaffId`). `profiles.tutor_id` = the **main tutor** (one;
changing it = picking another; every change is a row in
`student_tutor_changes`, shown as «Tutor history» on the card; written by
`writeMainTutor`, `lib/school/assignment-server.ts`). `profiles.student_status`
= learning / paused / left, NULL = «Not enrolled yet» (pure
`lib/school/student-status.ts`, tested). School-added students start
«Learning» (also the optional «Main tutor» in the Add student form). The main
tutor counts like a trial / group tutor: `canTeachStudent`,
`assignedStudents` (main first, «Your student» on `/tutor/students`),
`isOwnStudent` (invites), `studentLinks`, the Students menu link
(`hasMainStudents`), `wishModeFor`. **«Left» hides the student from tutors**
(their list, groups as the tutor sees them, invitations, their pages); the
data stays and the student still signs in; «Paused» shows a badge. The
school list: Status column, Tutor = main tutor else the trial tutor
(«trial lesson» under it), filters by tutor (incl. «No tutor») and status
(default «All but left»). Both columns hidden from anon / authenticated
(133 redefines `regrant_profiles_select()` again) and guarded by
`protect_profile_student_assignment`.

**Teachers page (stage 1c, admins only, no migration):** `/school/teachers`
(«Teachers» in the school header for admins; `canManageSchoolTutors`,
checked again in `lib/actions/school-teachers.ts`). Rows (`loadTeachers`,
`lib/school/teachers.ts`; pure `teachers-core.ts`, tested): school staff
(coordinators, admins, Englobal tutors) with main / trial / group student
counts, last sign-in, Blocked; below, «Not Englobal» tutors still named on
school students / groups / trials or added by the school. «Add teacher»
(`addTeacher`): an email of a self-registered tutor → only marked Englobal;
a student's → refused; new → `createUser` + profile `tutor`,
`school_tutor = true`, `added_by` / `added_at` + an English letter from
EnGlobal (`teacherLetter`) whose button is `/invite?token_hash=…`
(`components/auth/staff-invite-sign-in.tsx`, verifyOtp in the browser →
`/go`; an old link → `/login`). Shared letter plumbing:
`lib/school/invite-server.ts` (`oneTimeTokenHash`, `sendLetter`, also used
for students). «Disable access» (`disableTeacher`, tutors only, never
yourself): main students (logged in their Tutor history), groups and open
trial requests go to the chosen teacher or nobody, then `school_tutor =
false`. **A tutor who is not Englobal sees no school students** (1c):
`isSchoolStaffMember` (`lib/student-groups/server.ts`) gates
`canTeachStudent`, `assignedStudents`, `loadTutorGroups`, `isInTutorGroup`,
`hasTutorGroups`, `hasMainStudents`, `isOwnStudent` and the tutor menu's
Students link. «Block sign-in» (only after access is disabled):
`auth.admin.updateUserById(ban_duration)`; «Mark Englobal» gives access back.

**15д (owner, 2027-01-02): coordinators manage teachers too.**
`canManageTeachers` (coordinator / admin) gates `/school/teachers` (in the
main menu for both) and every action in `school-teachers.ts` (add, invite,
disable, «This is our teacher» = mark Englobal, block / «Restore access»).
The Englobal checkbox in All accounts stays admin (`canManageSchoolTutors`);
role changes stay with `set_user_role()`. The page: our teachers; «Old
accounts to review» = every tutor not ours and not blocked
(`loadTeachers({ everyTutor: true })`, `toReview`) with «Block all N others»
(`blockUnreviewedTutors`: bans them, data kept); «Blocked» (folded) with
«Restore access». Names open the **teacher card** `/school/teachers/<id>`:
lessons and hours a week (`weeklyLoad`: running weekly slots, not paused;
tested), «Every week» (each slot → its group / individual card, with the
teacher's rate today from 162), next lessons, groups, own (main) students,
the row actions.

**Landing pages (2026-12-19, owner: separate landings for students and
teachers):** `/` (`src/app/page.tsx`) is the **student** landing, Ukrainian:
hero «Англійська за картою знань» with one door «Отримати свою карту» (→
`/start`, «Уже маю акаунт» → `/start/login`; signed in → «До мого
кабінету» `/go`) and a small «Ви викладач? For teachers →»; then the problem
(the owner's plateau quotes), the map's four states, steps test → map →
trial → lessons by the map, «Звичайні уроки vs уроки за картою», «Чому
цікаво» + simulation lessons, closing door. Copy comes from the owner's
product description (`docs/content/product-description.md`) but **promises
only what is built** — no AI auto-updates, homework between lessons,
monthly reports or AI hints until they exist. `/teachers`
(`src/app/teachers/page.tsx`, English; «For teachers» in `SiteHeader`):
live lesson screenshot, 25+ activities / guide / small groups / student
maps, why it works + simulations, Sign up / Sign in. Shared bits
(`SIMULATIONS`: covers from the lesson-images bucket, labels checked against
their real mechanics; `SimulationGrid`; `Door`) in
`components/marketing/landing-parts.tsx`. Screenshots in `public/landing/`
(`map.webp`, `next-steps.webp`, `live-lesson.webp`) are rendered from the
real components with demo data — re-render them when those screens change.
Photo slots `LANDING_PHOTOS` (`components/marketing/landing-photo.tsx`): a
slot without a photo renders nothing; prompts in
`docs/content/landing-photo-prompts.md`.
**Link previews (2026-12-19):** `/` shares in Ukrainian («EnGlobal —
англійська за картою знань», `public/og-englobal.jpg`, locale uk_UA);
`/teachers` and every other page use `public/og-image.jpg` (English,
teachers). Both rendered by `scripts/og/make-og.cjs` with the network
mark `public/edugine-network.svg` (owner's pick: a hexagon of linked nodes,
the top-right one yellow; the old gradient «E» is no longer used there). Site-wide default title/description
in `app/layout.tsx`: «Live Interactive English Lessons» — no more «for
online tutors».
Two brands (owner, 2026-12-29): **EnGlobal is the school, Edugine is the
platform.** On the pages students see, the header is the EnGlobal wordmark
alone: `EnGlobalWordmark` (`components/brand/englobal-mark.tsx`, `tone`
dark / light: grey or white letters with a blue «G», from the logo without
the «Modern training technologies» line) in `SiteHeader` when `brand` is
`SCHOOL_NAME` (student landing), `/start`, `/start/login`, `/start/invite`,
`/test/<slug>`, the student cabinet and the school cabinet. The school
mark is `EnGlobalMark`: «EnG» on a rounded tile (`variant` 'ink' = main,
dark grey tile, logo blue «G» #00A8D0, `public/englobal-mark.svg`; 'blue' = logo
blue tile, dark grey «G», `englobal-mark-blue.svg`; PNGs
`englobal-mark-512.png` / `englobal-mark-blue-512.png` for use elsewhere).
It is the tab / home-screen icon of those pages (`ENGLOBAL_ICONS` in their
`metadata.icons`), not a header logo; the old petal logo is not used.
`EdugineMark` (`components/brand/edugine-mark.tsx`, `tone` light / dark)
stays on platform pages: `/teachers` and other «Edugine» headers, the tutor
cabinet, `/play`, `/invite`, auth pages, 404, the tutor welcome screen,
and the site favicon (`public/favicon.ico`, `apple-touch-icon.png`; no
`app/favicon.ico`, so a page's own icons win). The old graduation cap and
gradient «E» are gone (`edugine-mark.svg` / `edugine-lockup-dark.svg`
unused).

**Student path (plan stage 1, 2026-12-19):** the landing page's student
door (signed-out visitors only) → `/start` → goals
→ **straight into the map test** (`loadMainTestSlug` /
`startNextPath` in `lib/student/main-test.ts`: the first self-serve lesson
with a slug, the same order as on `/student`; none → `/student` as before;
`/start` also fires the `test_page_viewed` beacon for it) → Finish →
`/student/map`, which links «Записатися на безкоштовний пробний урок ↓» to
the trial card (`#trial`) while there is no request.

## Self-paced test (stage 2, 087; player v2)
- An **admin** (only admin: `canManageStudentTests`) turns a lesson into a student test with the **Student
  test** switch in the lesson editor (`lessons.self_serve = true` + `slug`) →
  link `/test/<slug>`. Visibility is separate: the lesson can stay private.
- `sessions.student_id` set → self-paced session: host_id = lesson owner,
  status `active` at once, one open session per student+lesson. Rendered by
  `components/play/self-test-player.tsx`, **not** PlayerView (live
  host-driven sessions are untouched).
- It's a diagnostic: **no right/wrong, no score, no correct answers on the
  student's screen**. `lib/self-test/safe-items.ts` strips answers before
  anything reaches the browser (Word Choice choices are shuffled with their
  stored index). Playable: Fill the Gap, Word Choice, Correct the Mistake,
  Sentence Builder, Find the Mistake, True/False (item by item), Speed Match
  (one screen per activity, no timer; pairings hidden behind per-session HMAC
  tokens, `lib/self-test/match-token.ts`) and Content Block (own screen; a text that isn't the first
  activity stays open above the questions after it). Others are skipped.
- Every answer → `recordItemResponse` (`lib/actions/self-test.ts`) →
  `item_responses`, graded server-side by `lib/self-test/grading.ts`.
  `auto_correct` is three-valued: true / false / **null = skipped** («Не знаю»,
  "?" or empty). For the map a skip ≠ a mistake (fog vs border).
- Grading normalises case, spaces, curly quotes, closing punctuation and
  contractions (don't = do not; not 's/'d). Spelling tolerance comes with
  stage 4; `answer_raw` is kept for re-grading.
- Resume skips answered items. Finish sets status `finished`; nothing
  deletes sessions with a student_id (endSession, host purge, cron all skip).

## Item codes and bulk import
- A bulk-import line may end with `{ITEM CLUSTER}`, e.g. `{A7 G3}` →
  `content_items.item_code = 'A7'`, `cluster_code = 'G3'` (own columns, never
  in `data`, never sent to students). Parsed in `lib/item-tags.ts`; applied in
  `parseBulkText` (all mechanics) and in the Fill the Gap editor's own bulk
  import; moved to columns in `bulkCreateContentItems`; copied on duplication.
- Fill the Gap inline blanks: `I **am/'m** from Kyiv.` — `/` separates
  alternative correct answers (stored as `blank.answer = "am/'m"`; checked with
  `isFillTheGapBlankCorrect`). Correct the Mistake's corrected sentence takes
  alternatives the same way (`I saw it./I watched it.`; diffs use the first).
  Human guide: `docs/bulk-import.md`.
- The competency-map spec (test set A/B, clusters, state rules, nodes and
  edges) is in `docs/karta/`.
- **Whole-lesson import (095):** `POST /api/import/lesson` with a personal key
  (`Authorization: Bearer egk_…`; *School → Admin → API keys*, `/school/api-keys`, **admin only** (`canManageApiKeys`, also checked when a key is used); only the
  SHA-256 is stored in `tutor_api_keys`) or the «Import lesson (JSON)» button
  on `/tutor/lessons` (admin only too; same format, as the signed-in user). The owner comes
  from the key/session, never the body; always a private draft. Pure
  validation `lib/lesson-import/core.ts` (tested; bulk-import `parseLine` +
  `validateItem` + editor mode rules; `map_codes` admin only), write via
  `import_lesson()` in one transaction, `"dry_run": true` writes nothing.
  Format: `docs/lesson-import.md`.
  **Editing (096):** `GET /api/lessons`, `GET /api/lessons/<id>` (export with
  activity ids), `PUT /api/lessons/<id>` → `update_lesson()` in one
  transaction: id = update in place (settings kept, items replaced), no id =
  new, left out = unlinked (set kept); a set shared with another lesson (or
  twice in this one) → copied for this lesson (copy on write). Refused:
  student-test lessons (`self_serve`), others' lessons.
  **One activity in place (101):** `GET` / `PUT /api/sets/<id>` →
  `update_set()`: title + items replaced, no copy — every lesson using it
  changes (`used_in` in the response); refused if one is a student test.
  `DELETE /api/sets/<id>` (2026-12-25) removes a set no lesson uses (409
  with `used_in` otherwise; `?dry_run=true`) — clean up sets a lesson PUT
  unlinked.
  Swipe Battle labels: `swipe_labels` `{ left, right }` (082 columns; set
  after an import, the import itself doesn't take them).
  Since 102 also `description` (the set's own text: shared useful phrases,
  scenario, questions — per mechanic, see the doc); any part left out is
  kept.
  The Edugine cloud environment allows www.edugine.app and carries the
  owner's admin key, so Claude can import/edit lessons there directly.
  **Images (2026-12-20):** `PUT /api/lessons/<id>/image` (admin key,
  `setLessonImage`, pure checks `lib/lesson-import/image.ts`, tested): a
  cover or a simulation scene image as base64 WebP / JPEG ≤ 380 KB, stored in
  `lesson-images` under the owner's folder like the editor's upload. The
  owner's photos for lessons are in their Google Drive folder «фото до
  уроків» (files named `Title LEVEL.png`, scenes `S01 …`): Claude
  downloads, compresses (covers 1280 px, scenes 1920 px, WebP q75) and sets them.
  **Lesson Board pictures (2026-12-28):** the same `PUT …/image` with the
  board activity as `target` puts a picture on the prepared board
  (`"board": "replace" | "add"`, `"locked"`; pure `lib/lesson-import/board.ts`,
  tested; bucket `lesson-board-images`). Drive names: `B01 Title LEVEL.png`
  (`B02` = a second picture on that board). **File names have no punctuation** (owner, 2026-12-28): the title with commas, colons, ?, !, quotes, dashes and brackets removed, then the level — `Hotel Check In This Isnt the Room I Booked A2.png`; match a file to a lesson by the title with punctuation stripped (older files may still carry `(LEVEL)`).
  **Programs (2026-12-26):** `GET` / `POST /api/programs`, `GET` / `PUT
  /api/programs/<id>` (modules in order with their lessons; PUT replaces
  the structure given, parts left out kept) — Claude adds every new school
  lesson to its program right after saving it.
  **Student tests: append only (120):** `POST /api/lessons/<id>/test-append`
  (`appendToStudentTest`, pure `lib/lesson-import/test-append.ts`, tested;
  `append_student_test()` in one transaction): `append_items` = lines after
  the last item of an existing activity, `add_activities` = new activities
  after the last one; nothing in the test changes or is deleted, so students
  mid-test and their maps are safe. A repeated item code is refused, a code
  not in `map_items` is a warning. PUT still refuses student tests. The
  map test is the lesson **My English Map** (`47e699d2-…`, slug from the
  Student test switch; the docs' «Карта: банк» = this lesson).
  **Content corrections go through this API, never through migrations or
  PRs** (owner's rule, 2026-12-15): `PUT /api/sets/<id>` for one activity
  (dry run first, check `used_in`), `PUT /api/lessons/<id>` for lesson
  fields / map codes / the activity list. Migrations are only for schema and
  for fixing data broken by a bug across many lessons.
  **Apply lesson edits directly** (owner's rule, 2026-12-17): when a lesson
  fix is asked for (also via another Claude chat on the owner's Allow), save
  it through the API right away — no PR, no merge, no extra "shall I save?".
  Still: dry run first, check `used_in`, re-read after saving, check the
  public lesson page, then report what changed. Ask first only when the
  content itself is your guess (e.g. reconstructed or newly written items).

## Exercises update the map (plan stage 8, 127)
- Variant A (owner, 2026-12-20): **one map code per activity** —
  `set_map_codes` (set → `G11.3` or `G11`; hidden like `lessons.map_codes`:
  no policy, service role). Admins set it with the «+ map» chip on the
  activity card in the lesson editor (`components/tutor/activity-map-code.tsx`
  → `updateActivityMapCode`; not for student tests) or
  `PUT /api/lessons/<id>/activity-codes` (all or nothing; `GET` shows
  `map_code`). Only scored mechanics (`PRACTICE_KIND` in
  `lib/map/practice.ts`: production = Fill the Gap, Correct the Mistake,
  Sentence Builder; the rest recognition); never F / W codes.
- A signed-in student's live result on a coded activity → `map_practice`
  (outcome: ≥ 80 % success, < 50 % struggle, else neutral; ≥ 3 answers).
  Rules (`applyPractice`, tested; agreed with the owner): Не перевірено →
  Ростете on a struggle; Не перевірено / Ростете → Впізнаєте on any success;
  → Знаєте after production successes on 2+ different Kyiv days;
  Забувається → Знаєте on one production success; Знаєте → Забувається after
  the last two counted results are struggles in different lessons. Only
  evidence after the code's last non-practice change counts. History and
  states use the new source `practice`. Guests never count.
- **When:** `applyPendingPractice` (`lib/map/practice-server.ts`) runs at the
  start of `loadStudentMap` (the student's pages and the staff student
  pages): new or redone results → `map_practice` (`newPracticeRows`), then
  `practiceChanges` for the codes just practised — a skill code moves that
  skill (every rule) and its topic only down (one skill doesn't make a topic
  known); a topic code moves the topic. Only students who already have a map
  (took the test). History note «Live lesson exercises»; the coordinator
  report's «From exercises» counts students per topic.

## Lesson vocabulary (stage 4·0, 111)
- `lessons.vocabulary` jsonb `[{ word, meaning, example?, translations? }]`,
  max 40 words + 20 phrases (DB check 60, 155), word ≤ 80 / meaning ≤ 200 / example ≤ 300; a repeated
  word is a warning. **meaning = a short explanation in simple English**;
  **translations = `{ "uk": "…" }` by language code** (owner's wish,
  2026-12-18: Ukrainian now, lessons must be localizable later — add `pl`,
  `de`… without a migration). Students see the translation in their language
  first (`vocabDisplay`, `VOCAB_UI_LANG = 'uk'`), else the meaning. Pure
  rules `lib/lesson-vocabulary.ts` (tested): `validateVocabulary`,
  `parseVocabularyLines` («word | meaning | example | Ukrainian»),
  `readVocabulary`.
- Any author sets it: «Lesson vocabulary» in the lesson editor
  (`components/tutor/lesson-vocabulary.tsx` → `updateLessonVocabulary`, own
  lessons; columns word / meaning / translation / example; the UI says «translation», not «Ukrainian» — owner, 2026-12-18), the lesson import /
  `PUT /api/lessons/<id>` (`"vocabulary"`; left out = kept, `[]` = cleared;
  export and dry run include it). `import_lesson` / `update_lesson`
  redefined in 111. Copied on duplication.
- **Shown:** in the live lesson the host's «Vocabulary» button (top bar,
  waiting room too) opens `components/play/vocabulary-overlay.tsx` for the
  host and broadcasts `vocabulary` with the words to every student (resent
  to late joiners); students can close / reopen it («📖 Слова уроку») until
  the host hides it. The player page never gets the words otherwise (owner's
  choice: students don't see them before the host shows them). Also listed on
  the lesson page (`LessonPreviewBody`).
- **Useful phrases (155, owner 2026-12-26):** an entry with `kind:
  'phrase'` (`isPhrase`; absent = a word) — 40 words + 20 phrases
  (`VOCAB_LIMITS.phrases`; the DB check is 60 since 155). Editor: a Word /
  Phrase chip per row, «Add phrase», paste lines starting «phrase:».
  Students see «Слова» tiles, then «Корисні фрази» (wider, 2 columns) in
  the Lesson words window; «Матеріали уроку» and the lesson page list them
  after the words. `student_words.kind` (155) keeps it when saved
  (`addLessonWords`; before 155 saved without it), else read from the
  word's lesson; My Vocabulary gets «Усе / Слова / Фрази» once there is a
  phrase. Content: 5–8 phrases per lesson, from its speaking tasks.
- **The words step (115):** the words are part of the lesson flow, not only a
  button (owner's choice, 2026-12-18: warm-up → lesson words → the rest).
  `lessons.vocabulary_after` (smallint, default 1 = after the first
  activity, the warm-up; 0 = not automatically). In the editor the words are
  a collapsed «Lesson words» card **inside the activity list, where the live
  lesson shows them** (owner's choice, 2026-12-18): drag it to move it
  (`wordsStepSlot` / `readWordsStepOrder` in `lib/lesson-vocabulary.ts`,
  tested; one keyed list so it keeps its state), «Edit words» opens the
  table and the select («after activity N» / not automatically → the card
  sits above the list) (`updateLessonVocabularyAfter`; copied on duplication; in the import /
  `PUT /api/lessons/<id>` as `"vocabulary_after"` — left out = default 1 on
  import, kept on edit; written right after the RPC, not inside it). In `SessionHostView` a plain «Next» after that activity first
  shows the words to everyone (same `vocabulary` broadcast) with «Next
  activity →»; once per lesson; a jump from the Activities list skips it;
  the list shows «Lesson words» there to show them again. Before 115 the
  host page reads it as 1. The student's own word list: 9a. No summary after ordinary lessons (plan changed 2026-12-18). `word_bank` / `word_cards` untouched.

## Answer sounds (owner, 2026-12-26)
- `lib/sound/feedback.ts` (Web Audio, no files; shares the output and the
  per-device mute with `lib/sound/spin-sounds.ts` via `soundOut()`):
  `playAnswer(correct)` — a bright ding / a soft low thud, a rising sparkle
  on runs of 3, 5, 8, 12… right answers; `playFinish(ratio)` — a short tune
  when an activity ends (brighter ≥ 80 %); `resetStreak()` on a new
  activity. Only on the **student's live screen**: `useIndividualQuiz.answer`
  (every new individual mechanic gets it for free) and the older individual
  panels (True/False, Multiple Choice, Swipe Battle, Word Choice, Fill the
  Gap, Correct the Mistake, Word Bank, Speed Match); `playFinish` in
  `PlayerView.handlePanelComplete`; `bindAudioUnlock` there too. The student
  mutes with `PlayerSoundToggle` (bottom left). **Never** on the host's
  screen (it is often shared on Zoom), in the map test or in homework (they
  don't show right / wrong while answering) — homework only gets a neutral
  `playFinish(null)` after «Завершити домашнє» (`SelfTestPlayer.finish`).
- **Cues and timers (points 4–5):** `playCue()` when the host moves the
  class to another activity (`game_started` / `activity_advance` with a new
  index) or newly shows the lesson words; `useTimerTicks(timeLeft, total,
  running)` (`lib/sound/use-timer-ticks.ts`) in the student panels' timer
  displays (Debate Roulette, Drama Event, Elevator Pitch, Hidden Role,
  Jigsaw, Mission Briefing, Predict & Verify, Roleplay Quest, Speed Debate,
  Taboo, Talk Time; not Swipe Battle's per-card timer): a quiet tick on the
  last 5 seconds, a «time's up» note at 0. The host page renders student
  panels as previews, so `SessionHostView` calls
  `silenceStudentSounds(true)` while mounted (the host's own spin sounds
  are separate and stay). A new individual panel that
  doesn't use `useIndividualQuiz` calls `playAnswer` itself.

## Live lesson tips for the host (117)
- `lib/host-tips.ts` (tested): `HOST_TIPS` keyed `mechanic_id:mode` with the
  mode the activity really runs in (`hostTipKey` → `effectiveMode`; a
  one-mode mechanic has one key; every mechanic × `allowedModes` must have
  one — the test checks, and that every "quoted" button name exists in the
  panels' code) + `lesson_words` (the words step, 115). Each tip: title +
  three English lines (students see / you see / what to do and when to move
  on) + `buttons`: the panel's buttons in the order used, `[label, what it
  does]` (a lowercase label = not a button, e.g. «a student's card»; the test
  checks the rest exist). In a lesson every panel moves on with «Next
  activity →» («Finish lesson!» on the last one); seven shared panels say
  «Finish» only in a one-activity game, next to their «End activity».
  **A new mechanic or mode needs its tip** (with the panel's own button
  names).
- **«Now» guide above every host panel** (owner's choice, 2026-12-19: the
  yellow card no longer comes up on its own): `lib/host-steps.ts` (tested)
  `hostGuideFor(mechanic, mode, state)` → `HostStepGuide`
  (`components/tutor/host-step-guide.tsx`) in `SessionHostView`. Step-by-step
  activities (Jigsaw, Predict & Verify, Hidden Role, Mission Briefing,
  Reading / Video, Talk Time, Speed Debate, Roleplay Quest, Elevator Pitch)
  use `HOST_STEPS[mechanic][step]` («Step n of N · title», what is happening,
  «Next: press "…"», «Optional:» — a timer only counts down, the step stays;
  `HOST_STEP_DONE` once finished); every other activity, and the words step
  (inside `VocabularyOverlay` via its `tip` prop), gets a one-step «Now ·
  title» guide from its tip (`guideFromTip`: students line + what to do). In
  the panels the button that moves on has `NextStepLabel` («↓ Next step»,
  bounces 4 times) above it; Jigsaw / Predict timer buttons are outlined
  `OPTIONAL_TIMER_BUTTON` with «· optional». A new step-by-step mechanic gets
  its steps here.
- The full tip (`components/tutor/host-tip-card.tsx`: students see / you
  see / what to do + Buttons) opens **only** from the «Tip» button in the
  top bar, under the guide; closes on the next activity. Students get
  nothing.
- Setting: `profiles.host_tips_off` — `/tutor/settings` «Live lesson guide»:
  «Show what to do in live lessons» (on by default; hides the guide, «Tip»
  stays) (`lib/actions/host-tips.ts`, own row via the user's client + RLS).
  `profiles.host_tips_hidden` (117) is no longer used. Before 117 reads fall
  back to the default, writes fail softly.

## Lesson Board loading and pictures (2026-12-19)
- The host's board is full width, 72vh; while the board state or the room
  loads a centred spinner (`BoardLoading`) shows instead of a blank area;
  the Excalidraw canvas is preloaded (`preloadLessonBoardCanvas`) as soon as
  the lesson has a lesson_board activity.
- Inserted pictures (`useLessonBoardWriteSync`): downscaled only above
  400 KB and 2048 px; photos (JPEG) stay JPEG 0.85, PNG / WebP / GIF are
  re-encoded as WebP 0.9 (PNG fallback), so transparency survives (JPEG
  turned it black). Already-inserted pictures keep their old quality.
- **What the class draws is never saved** (owner's rule, 2026-12-19): it
  lives only in that session's Liveblocks room (`lesson-board:<session>:<i>`;
  the floating board shares it). Every new session starts from the board
  prepared in the lesson editor (`initLessonBoardState`, the set's first
  item). The old write-back (`saveLessonBoardFinalSnapshot` on Next / End)
  is gone.

## My words — the student's own word list (stage 9a, 112)
- The list **belongs to the student** (owner's decision, 2026-12-18): they
  add, mark «Знаю», delete; tutors don't edit it (9c: tutors may only suggest).
- `student_words` (word, meaning, example, translations jsonb like 111,
  known, lesson_id SET NULL; one row per word per student, case ignored —
  unique index on `lower(word)`). RLS: the student reads / writes own rows
  only; anon nothing. Writes via `lib/actions/my-words.ts` (students only:
  `addLessonWords` from a lesson's vocabulary, skips words already there;
  `addOwnWord` = word + translation (stored as `translations.uk`) + example;
  `setWordKnown`, `deleteMyWord`, `myWordsAmong`; max 2000 words).
- **Names in English** (owner's choice, 2026-12-18), like My English Map:
  the window is **Lesson words**, the list is **My Vocabulary** (headings,
  the `/student` card, tab title, the floating «📖 Lesson words» button, and
  the save buttons «＋ Add to My Vocabulary» / «✓ In My Vocabulary» /
  «Add all to My Vocabulary»); other sentences stay Ukrainian.
- In the live lesson's Lesson words window (word cards, the word highlighted
  in its example — `highlightSegments` in `lib/lesson-vocabulary.ts`) a
  signed-in student (`joinAs`; also one with no name — they then type one
  to join) gets the save buttons (they turn ✓ at once and go back with a message if
  the server refuses — owner, 2027-01-01: they reacted slowly). Guests get none, but a line «Sign in as a
  student to add words to My Vocabulary» (`signInHint`, English). **Compact
  tiles** (owner, 2026-12-26: the full cards were too much, then a long
  list looked bad with many words): 🔊 · word with the translation under
  it · a round «+» (✓ when saved), 1 / 2 / 3 columns; a tap on the word
  opens its meaning and example across the whole row (`col-span-full`,
  dense grid, no holes), «Усі пояснення» / «Show details» opens all. White
  header; the host's title + a green «Students see this now» badge
  (`live`). Same window for host and students.
  **🔊 for every word** (owner, 2026-12-26): `SpeakButton`
  (`components/vocab/speak-button.tsx`) in that window, «Матеріали уроку»
  and My Vocabulary — plays `vocabulary[].audio_url` (lesson-audio bucket,
  set with `PUT /api/lessons/<id>/audio` `{ word, audio | drive | clear }`,
  `setWordAudio`) else the browser's English voice (speechSynthesis, en-GB
  first). Saving words keeps recordings (`keepWordAudio`). My Vocabulary
  takes the recording from the word's lesson (`student_words.lesson_id`,
  service role read of those lessons' vocabulary). Words can be voiced
  with ElevenLabs (paid plan since 2026-12-29).
  `/student/words`: gradient header with totals and a «Вивчено» bar, tabs
  Усі / Вчу / Знаю, search, «Додати слово» form, word cards.
- `/student/words` («Мій словник»: add form, «Вчу / Знаю», learning first),
  card on `/student`. Loader `lib/my-words.ts`. Next (plan 9a/9b): «Додати в
  мій словник» on the lesson summary (4a), export for Anki / Quizlet.

## Word training (stage 9b, 160)
- Spaced repetition on `student_words`: `review_step` (0–5), `due_at`,
  `reviewed_at`, `reviews`, `lapses`. Right answer → next review after 1, 3,
  7, 14, 30 days; right at the 30-day review → `known`. Wrong → step 0, due
  tomorrow. New words are due at once; «Ще вчу» again restarts the word today.
- Logic in `lib/word-training.ts` (pure, tested): `nextReview`, `exerciseFor`,
  `checkTyped` (case, punctuation, a leading «to»/article ignored; one letter
  off in 5+ letters = typo, counted right), `chooseOptions`.
- **Exercises** (owner, 2026-12-29: «різні механіки для вивчення та
  повторення»), from mechanics students know: new words (step 0, 3–5 of
  them, `matchGroup`) first in one **Match** round (tap a word, then its
  translation; a wrong pair counts against that word); then one per word,
  picked at random from `STEP_KINDS[step]` (`exerciseFor`, with fallbacks
  when one can't be built): 0 **choose** the translation of 4; 1 **reverse**
  (the translation, pick the word of 4) or choose; 2 **letters** (build it
  from letter tiles, a phrase from word tiles; `letterTiles`,
  `tilesMakeWord`) or **listen** and type; 3 **gap** (the example with a
  gap, pick the word; `gapSentence` finds a form: works → work, a verb
  without «to», a phrase without its «…» — `bareWord`), listen or letters;
  4 **recall** (the translation, type the word) or listen; 5 recall. A word
  back after a mistake gets the easy version (step 0).
- `/student/words/train` (`WordTrainer`): 15 due words a session, oldest due
  first; only the first answer counts (`reviewWord` action, own rows, only
  when due); a wrong word comes back at the end once for practice; summary
  with «знову через N днів». «На сьогодні N слів» on the `/student` tile
  (links to training when N > 0) and a «Тренувати» button on My Vocabulary.
  Ukrainian UI (student screen).
- **My Vocabulary shows the way** (2026-12-29): `loadMyWords` reads
  `review_step` / `due_at` (`step`, `dueAt`); compact cards — word, 🔊,
  translation, five stage bars + «Етап 2 з 5 · через 3 дні» / «Нове ·
  можна тренувати» / «Вивчено», ✓ and 🗑 as icons, «Приклад» opens the
  English meaning and example; the header says «На сьогодні все ✓ · далі
  завтра, 5 слів» (`nextReviewDay`, Kyiv days, `daysUntil`) when nothing is
  due; the bar is «Прогрес вивчення» = stages passed (`listProgress`: a
  known word = all the way), so it grows after every training. A phrase's
  closing «…» stays as written (owner).

## Competency map tables (089)
- Reference: `map_clusters` (+ adaptive `block`), `map_cluster_edges`,
  `map_nodes`, `map_node_edges`, `map_items` (the 60-item bank: item_code →
  cluster, node, production/recognition), `map_settings` (adaptive
  thresholds). Seeds are **generated**: `node scripts/gen-karta-seed.mjs`
  (from `docs/karta/` nodes.csv, node_edges.csv, bank.md; fails on
  inconsistencies). Change the docs, regenerate, ship as a new migration.
  **124** (`124_map_set_d.sql`, map_items rows only; 119 stays the full
  seed, `ITEM_MIGRATIONS` in `test-seed.ts` adds them): **set D**,
  86 items D1–D86 (`bank.md`, section «My English Map: Topic Check»; 4 per
  test topic A2–B1+, G15 / G16 5) for the star
  map's «Перевірити» button. They live in their own lesson **«My English Map:
  Topic Check»** (`6fb37f29-…`, imported 2026-12-19; 125 makes it a student
  test without a slug — listed nowhere, edits through test-append), so the main test (which
  asks only its own lesson's items) is unchanged; engine tests simulate the
  main test without set D. **126** (`126_map_set_d_wave2.sql`, also in
  `ITEM_MIGRATIONS`): wave 2, D87–D131 (bank.md «Хвиля 2»): R1 (text B1),
  G8, the skills no item checked (G8.4, G9.5, G10.1, G10.8–10, G11.5, L2.6,
  L2.8) and every skill of the C1 topics (G17–G19, L7, L8, R2 with a text
  C1). Appended to the Topic Check lesson on 2026-12-19 (grammar / vocabulary
  at the end of its activities 1, 2, 5; the two texts with their questions as
  new activities at the end). Now every skill the test checks has an item
  (engine test «126»); only G3.2 has none (a short item can't tell it from
  Past Simple). C2 (G20, L9, R3) after the review. The latest full seed
  migration is **161** (`161_map_bizconnect_nodes.sql`, 47 clusters, 232
  nodes, 248 items; `ITEM_MIGRATIONS` empty): the BizConnect Pro nodes
  (owner approved 2026-12-29) — L10.7 talking about a company (A2), F11.6
  talking about your job (A2, tutor-judged), L10.8 figures and trends (B1);
  L10 / F11 now A2–B2; set D wave 5, D172–D175 (bank.md «Хвиля 5»),
  appended to the Topic Check lesson once 161 runs. Before that, **130**
  (`130_map_vocab_nodes.sql`, 229 nodes, 244 items): 10 vocabulary skills the lessons
  already train (owner approved 2026-12-20) — L2.9 clothes, L2.10 films,
  L2.11 crime, L3.6 extreme adjectives (B1); L8.6 data and trends, L8.7
  problems and solutions, L8.8 conflict, L8.9 ethics / sustainability,
  L8.10 research (C1), L8.11 production, quality, safety (B2) — plus set D
  wave 4, D152–D171 (bank.md «Хвиля 4»), appended to the Topic Check lesson
  once 130 runs. Before that, **128** (`128_map_business.sql`, 219 nodes):
  **Business English B1–B2** (owner approved 2026-12-20) — L10 business
  vocabulary, L11 negotiations (both `test`, block NULL, set D items to
  come), F11 business conversation and W2 business letters (tutor-judged);
  shown to everyone, not in the entry test. **129**
  (`129_map_set_d_business.sql`, now inside 130): set D wave 3,
  D132–D151 (bank.md «Хвиля 3»), two items per L10 / L11 skill, appended to
  the Topic Check lesson on 2026-12-20. Before that, **119**
  (`119_map_test_c1.sql`): the test's
  **C1 part** — block `advanced` (G17, G18, G19, L7, L8, R2; the check on
  `map_clusters.block` allows it), 13 items of set **C** (C1–C13 in
  `bank.md`), gate `upper_gate_min_ratio` = 0.6 after the upper block
  (`nextItem` reason `upper_gate`). The engine asks only items present in the
  bank lesson, and `blocksWithItems` counts the parts («Частина N з 3» until
  the set C lines are in «My English Map», then «з 4»). Before that, **118** (43 clusters,
  200 nodes): **C1 and C2** (2026-12-19, owner: «зроби карту вмінь»; Claude's
  draft, a C1–C2 methodologist reviews) — C1: G17 emphasis (inversion,
  cleft), G18 impersonal passive + hedging, G19 past modals + advanced
  conditionals, L7 register + collocations, L8 professional vocabulary
  (finance, strategy, projects, people, sales — the school's 43 C1 lessons
  are business English), R2 reading C1, F7 presenting, F8 persuading /
  negotiating, F9 meetings + difficult conversations, W1 business writing
  (new prefix W, check_method speaking = the tutor judges; «Письмо» group
  in the list and LevelView); C2: G20, L9, R3, F10. All block NULL, no test
  items yet: everyone sees them as fog on the outer C1 / C2 rings until a
  lesson or the tutor sets them; lessons can carry their codes now. Before
  that, **116** (29 clusters, 141 nodes): 15 A2 nodes the lessons train (G1.7, G10.8–10, L2.6–8) and
  three new clusters **G15** (articles, some / any), **G16** (prepositions),
  **F6** (keeping a conversation going; also in the tutor lesson form).
  G15 / G16 have no test items yet, so `block` is NULL — they stay out of
  the adaptive test and its gates until items are added. Engine tests read
  the seed from `SEED_MIGRATION` in `lib/map/test-seed.ts` — point it at the
  newest full seed migration (items-only ones go in `ITEM_MIGRATIONS`). Inner star-map rings widened (Основа 160, B1 285)
  for the extra A2 clusters.
- Per student: `student_cluster_states`, `student_node_states`,
  `student_map_history` (prev_state + source test/lesson/tutor). Read: the
  student and coordinators/admins; written only by server code (service role).
- Item content stays in `content_items` (matched by `item_code`).

## Map engine and adaptive test (stage 4)
- `lib/map/engine.ts`: pure state rules (`computeClusterStates`,
  `computeNodeStates`) and adaptive `nextItem` — one module for both. Tests:
  `src/lib/map/engine.test.ts` (vitest, `npm test`; reads the real seeds
  from 089). Change the rules → change the tests.
- `lib/map/server.ts` (service role): load map + settings, a session's
  responses per item code (A30-style multi-statement items combined),
  `recomputeMap` on Finish → `student_*_states` + `student_map_history`.
- A self-serve lesson is **adaptive** when its items carry codes from
  `map_items` (`lib/self-test/adaptive.ts`): `/play` renders
  `AdaptiveTestPlayer`, the server picks every step (`nextAdaptiveStep`),
  the browser shows «Частина N з 3». Other self-serve lessons stay linear.

## Student map screen (stage 5a)
- `/student/map` (and a card on `/student`): clusters grouped grammar /
  vocabulary / reading / speaking, state colour + «попередньо», the "can do"
  nodes inside (`<details>`, no client JS). Loaded by
  `lib/map/student-map.ts` (service role); UI in
  `components/student/competency-map.tsx`. The adaptive test's Finish goes
  straight to `/student/map`.
- **Star map** on top of `/student/map` (`components/student/star-map.tsx`,
  client; ported from the clickable prototype). Geography = difficulty and
  never moves: clusters (constellations) sit on four rings by the average
  level of their nodes — basics in the centre, then B1, upper B1, B2
  (`RINGS` in `lib/map/star-layout.ts`, pure, tested; sectors keep
  `map_clusters.position` order; rings rotate a little to avoid collisions;
  coordinates rounded for hydration). Progress is colour only, **one palette
  everywhere** (`lib/map/palette.ts`, star map + list + legend): green
  «Знаєте», pale green with a dashed rim «Схоже, знаєте» (= knows +
  `provisional`, one task decided; cluster-level, so all its known nodes),
  blue «Впізнаєте» (passive), yellow «Ростете» (border), red «Забувається»
  (fading), grey dashed «Не перевірено» (fog). Legend bar under the map: tap a
  state to light only those skills. Nodes in learning order; click → panel
  with the skills (state + level); pan/zoom; the first next step pulses.
  **Levels A1 and C1 / C2 ready (2026-12-19, plan К3's first question):**
  `LEVEL_BANDS` A1 · A2 · B1 · B2 · C1 · C2 (`lib/map/star-layout.ts`); the
  filter, «Мій рівень» and «За рівнями» show only the levels the map has
  skills of (today A2 · B1 · B2); rings C1 (r 620) and C2 (r 740) outside B2
  are drawn only when a cluster sits there, and the full view grows from
  `layout.outer` (500 → the old -60 / -50 / 1120). A1 skills sit in «Основа».
  So adding C1 / C2 / A1 nodes to `nodes.csv` needs no screen change.
  **Opens zoomed in** (owner, 2026-12-19: the whole sky was too small to
  read): `homeRadius(level, outer, compact)` in `star-layout.ts` (tested) —
  the student's level and the next one in view (A2 → upper-B1 ring, B1 →
  B2, B2 → C1; no level → all); a phone-wide map (< 640 px, set after
  mount) one ring closer. Picking a level in the filter and closing a panel
  fly back to that view; «⤢ Уся карта» shows everything.
  **Level filter** «Усі · A2 · B1 · B2» (opens on the nearest level not closed;
  «Усі» if none) is cumulative: a level lights itself
  and everything below (B1+ = «верхня частина B1» inside B1; labelled «рівні
  орієнтовні» until a methodologist checks the levels —
  `docs/karta/plan-cefr-overlay.md`). The panel counts per level with
  everything below («До B1 включно», plus «з них B1») and marks the nearest
  level not closed (< 80% of its own checked skills known).
  **Design search (2027-01-01):** what was tried for showing levels and
  what the owner disliked (circles, blobs, a blurred level area — PR #297
  closed, a light theme, honeycomb boards, 3D) and the ideas left open
  (a continent / star-sky layout, white twinkling stars for open-but-
  unchecked skills): `docs/karta/map-design-ideas.md`. Owner: the map stays
  unchanged for now.
  **«💼 Бізнес»** (owner, 2026-12-20): a toggle under the level filter
  also lights the work / business topics, at every level, with a gold
  dashed halo and a gold label (`BUSINESS_CLUSTERS` in `lib/map/business.ts`:
  L1, L10, L11, F11, W2, L8, F7, F8, F9, W1). **It never dims the level
  filter** (owner, 2026-12-20: «рівні підсвічують рівні, бізнес підсвічує
  бізнес»): lit = up to the level OR a business topic. A level button keeps
  it on; the view doesn't move. View only.
  **«✦ Мій рівень B1: що вмію →»** — a flat glowing pill (top right under the
  level filter; on phones a full-width row under the map; the chosen
  level, else the nearest not closed): opens `LevelView` over the dimmed sky —
  every skill of that level written out, topic by topic (Граматика / Лексика /
  Читання / Мовлення, easier → harder): known etc. glow in their colour, fog is
  a hollow star with grey text, no glow; «Показати нижчі рівні» adds lower
  levels; a topic opens its panel; the same button, now «← Повернутися до карти», closes (so does «Показати на карті» —
  the next-step button in the side panel, which flies to that constellation). The sky itself is
  unchanged by it.
  **Guess from the topic** (`lib/map/guess.ts`, view only): the test asks 1–2
  tasks per topic (60 tasks, 126 skills), so in a topic the test found
  «knows», unchecked skills up to the highest known skill's level are shown
  «Схоже, знаєте» (`MapNodeView.guess`, state 'knows'); harder ones stay fog.
  Stored states, the report and next steps don't change.
  **Guess from the level** (`guessFromLevel`, 2026-12-19, owner: basics like
  articles stayed grey for strong students): a topic the test doesn't check
  (all its skills fog, `check_method` test — G15, G16, C1/C2 topics) shows a
  skill «Схоже, знаєте» when the student has ≥ 6 checked skills above its
  level and ≥ 70% of them known; if all its skills are guessed, the topic
  reads knows + provisional with `levelGuess` («висновок за вашим рівнем»).
  Speaking topics are left alone. View only, like the topic guess.
  `loadStudentMap` also returns `clusterEdges`, `nodeEdges` and node `level`.
  **Recommended lessons** (2026-12-19, owner: «рекомендовані уроки» on a
  constellation): the side panel lists up to 4 school lessons for the topic
  («Рекомендовані уроки», «тренує N вмінь, яких бракує» / «для повторення»,
  «Уроки проходять наживо з викладачем»). Picked on the server by
  `recommendForCluster` (`lib/map/recommend.ts`, pure, tested): lessons
  naming a skill the student doesn't know yet first, then the whole topic,
  then skills shown «Схоже, знаєте» (a guess or a provisional topic: `sure:
  false`, to confirm), then known skills; ties by level, then title. Picks are
  spread over the skills (2026-12-20, owner: three lessons on one skill hid
  the rest): each next lesson adds the most skills not yet covered. `loadRecommendedLessons`
  (`recommend-server.ts`) reads the school's lessons (`school-lessons.ts`,
  shared with Map coverage: staff owners, no tests, no copies); the browser
  gets cards only, never codes. A card opens the **lesson sheet** in the
  panel (owner, 2026-12-19: not the lesson page): cover (left out when the
  lesson has none), title, level, the student pitch (123, else the
  description's story part — `studentBlurb`), «Що тренує з цієї теми» (the topic's skills it trains, to
  learn first) and the wish button for that lesson (122). Also on the staff
  student pages (no button there).
  **«Перевірити» (125):** on `/student/map` a topic the test can check that
  shows any state but firm «Знаєте» (since 2026-12-19 also «Впізнаєте» and
  «Забувається»: production items can move them; `canOfferTopicCheck`) gets
  a card under its progress bar
  («Перевірити цю тему», N short tasks) while set D still has items the
  student never answered (`topicCheckRemaining`). `startTopicCheck` opens a
  session on the Topic Check lesson with `sessions.focus_cluster` (resumes one
  on the same topic; an open one on another topic is finished first) →
  `/play/<code>`: `adaptiveStep` asks `topicCheckQueue` (the topic's set D
  items not answered in any other session, production first, max 5; pure
  `lib/map/topic-check.ts`, tested), the player says «Перевірка теми: …»,
  «Завдання N з M»; «Повернутися до карти» → `recomputeMap` with `focus`:
  every answer of the student (latest per item, `latestResponses`) decides
  this topic only and its answered skills (unanswered skills keep their
  state). Speaking / writing topics (check_method speaking) get no button but a
  card «Це вміння перевіряє викладач у розмові» / «Письмо перевіряє
  викладач» (`TutorChecks`; «на уроці» with a tutor, else «на пробному
  уроці»). The lesson id is `map_settings.topic_check_lesson`. No funnel
  events for these sessions.
  **Learning wishes (121):** right under the progress bar and «Перевірити»
  (owner, 2026-12-19: not below the lessons) the student (only on
  `/student/map`) gets one button per topic: **«Додати в план навчання»** when they have a
  tutor (a trial request naming one, or a group with a tutor —
  `wishModeFor`), else **«Розібрати на пробному уроці»** (also puts «Хочу
  розібрати: <тема>» into the trial form's note via a `trial-prefill`
  window event, `prefillNote`, tested). Rows in `learning_wishes` (student,
  cluster, source plan / trial, status new → planned → done / dismissed; one
  open per topic; RLS: the student reads own; writes via
  `lib/actions/wishes.ts` with the service role). Staff see them in
  «Student's wishes» on `/tutor/students/<id>` and `/school/students/<id>`
  (`components/tutor/student-wishes.tsx`, status select; `canTeachStudent`)
  and in the trial requests table («Wants to work on»). **122:**
  `learning_wishes.lesson_id` — a wish from the lesson sheet names the
  lesson («Додати до плану навчання з викладачем»); one open wish per topic
  without a lesson and one per lesson; staff see «— lesson «…»».
  The old list is under «Показати всі теми списком». Sizes: on `/student/map`
  the map breaks out of the narrow student layout (negative margins, not a
  transform — a transform would break the fixed full-screen mode); its height
  is capped by the viewport; «На весь екран» = fixed inset-0, Esc closes.
  Staff see the same star map (Ukrainian, as the student sees it) on
  `/school/students/[id]` and `/tutor/students/[id]`, above the list.
- «Три наступні кроки»: `lib/map/next-steps.ts` (pure, tested): border
  clusters with all firm prerequisites known; goal (`GOAL_CLUSTERS`) → soft
  prerequisites known → most dependents; filled up with passive clusters.
  Skill wording per cluster: `CLUSTER_SKILLS`.

## Trial lesson requests (stage 5b, 091)
- `trial_requests`: contact method + contact, preferred times, note, the
  next steps the student saw (cluster codes), status new → contacted →
  scheduled → done / cancelled, `scheduled_at`, `staff_note`, `handled_by`.
  One open request per student (partial unique index). RLS: coordinators
  read; students have no policy (their pages read via server code, so the
  staff note never reaches them). Writes: `lib/actions/trial.ts`.
- Student: card on `/student/map` (`#trial`) and status on `/student`
  (`components/student/trial-request.tsx`). School: «Trial lesson
  requests» on `/school` (`app/school/trial-requests-table.tsx`).
- **Result after the trial lesson (stage 4б / 4в, 135; user stories У10 /
  В7):** on the staff student pages («Trial lesson result»,
  `components/tutor/trial-result-section.tsx` + `trial-result-form.tsx`;
  the student's tutors and coordinators / admins — `canTeachStudent`) the
  tutor sends a result: level (suggested from the map: `suggestLevel`, the
  highest level ≥ 80 % known), up to 3 gaps (map topics, pre-filled from the
  map's next steps), a school program (owned by coordinators / admins) and
  a package → `sendTrialResult` (`lib/actions/trial-results.ts`) inserts a
  `trial_results` row (service role only) and emails the student
  (`resultLetter`, Ukrainian, link `/student/result`). The tutor marks the
  map itself with the lesson form first (4а = stage 3a). The student sees a
  card on `/student` and `/student/result` (level, «Що варто підтягнути
  насамперед» with `CLUSTER_SKILLS`, program, package, «Записатися» /
  «Хочу дзвінок» → `respondToResult`); opening it counts views
  (`markResultViewed` in `after()`). No tutor comment (plan: «не робимо»).
  The school: «Trial lesson results» on `/school` (`trial-results-table.tsx`,
  `loadSchoolResults`: latest per student, «Wants a call» / «Wants to
  enroll» first with the trial request's contact, «Mark handled»), and three
  funnel steps (got a result, opened, want to enroll or a call). Packages:
  `/school/packages` (admins only, `school_packages`: name, lessons, price
  text, description, offered now); payment stays outside Edugine. Pure
  rules `lib/trial/result-core.ts` (tested).
- **Cabinet design (2026-12-25, owner: «інтуїтивно зрозумілі, стильні, сучасні»):**
  sticky blurred header with tabs Головна / Карта / Уроки / Домашнє /
  Словник on wide screens, a bottom tab bar on phones
  (`components/student/student-nav.tsx`), initials avatar; the home is a
  greeting by Kyiv time, the gradient main-action card, tiles
  (`components/student/cabinet-tiles.tsx`: My English Map with `MapStrip`,
  Домашнє with the open count, My Vocabulary with a known-words bar) and
  «Мої уроки». Finished tests are no longer listed.
- **One main action on `/student` (user story У2):** a gradient card at the
  top (`components/student/next-action-card.tsx`) picked by `nextAction`
  (`lib/student/next-action.ts`, pure, tested): a live lesson (its own
  LiveLessons card) → an unanswered trial result → a test in progress → no
  map: take the test → trial scheduled (date, Kyiv time) → trial request
  waiting → book a trial → «Далі: <first next step>». Empty «Мої уроки»
  says the button «Увійти на урок» will appear when a tutor invites them.
- **Staff notes on a student (В9, 136):** «Notes» on `/school/students/<id>`
  and `/tutor/students/<id>` (`components/tutor/student-notes*.tsx`,
  `lib/actions/student-notes.ts`, loader `lib/student-notes.ts`;
  `student_notes`, service role only): the student's tutors and coordinators
  / admins (`canTeachStudent`) add notes; the author edits / deletes their
  own, an admin any. The student never sees them; they stay when the tutor
  changes.

## Homework (plan stage 5а / 5б, 137; per lesson since 144; user stories У7 / В8)
- **Per lesson (144, owner 2026-12-25):** every lesson can have **one
  homework** — a lesson of its own (short, only exercises a student can do
  alone) with `lessons.homework_for` = the lesson (same owner; unique; not
  for student tests). Made with «Create homework» in the lesson editor
  (`components/tutor/lesson-homework-card.tsx` → `createHomeworkLesson`;
  the homework's own editor shows «This is the homework for …») or the
  import with `"homework_for": "<lesson id>"` (`homeworkTargetProblem`,
  `lib/homework/lesson-link.ts`; the export shows `homework_for` /
  `homework_lesson_id`; edit it with PUT like any lesson). Homework lessons
  are hidden from lesson lists (tutor lessons, dashboard, program pickers,
  school lessons → recommendations / coverage: `.is('homework_for', null)`).
  **Nobody assigns by hand and there is no due date** (owner): every
  signed-in student who was in a live lesson (a `live_lesson_results` row)
  gets its homework by itself — `syncAutoHomework` (`lib/homework/server.ts`,
  pure `autoHomeworkToCreate`, tested) runs when the student's or staff's
  homework lists / «Мої уроки» load, inserts `homework` rows with
  `auto = true`, `created_by` = the host of their first such lesson, once
  per student and homework (unique index; a removed one stays removed;
  lessons before the homework existed don't count). Guests get none.
  «Мої уроки» shows «Домашнє: зробити → / продовжити → / виконано · N%»
  under each lesson (`lessonHomeworkStatus`). Staff: «Homework» on the
  student pages lists it with «Remove» (`cancelHomework`: the student's
  tutors, the host, coordinators / admins). «Homework» left the tutor menu;
  `/tutor/homework` redirects to Students; the old assign form is gone.
  Content: Claude writes homework for lessons in waves (B1 first).
- **Missed lessons and lesson materials (145, owner 2026-12-25):**
  `session_attendance` keeps who was invited to a live lesson **that
  happened** (owner: only then): the BEFORE DELETE trigger
  `sessions_store_attendance_before_delete` copies the session's
  `session_invites` when the live session is deleted (End, the host's
  cleanup, the stale-session cron) and someone has a result in it; no FK to
  sessions, service role only. So «Пропущено» appears once the session is
  gone, not while it is still open. A student invited to a lesson that happened (someone
  has a result) but who has no result of their own **missed** it
  (`loadMissedLessons`, `lib/live-results/attendance.ts`, pure
  `missedSessions`, tested): they still get its homework
  (`syncAutoHomework`), «Мої уроки» lists it «Пропущено», staff see «Missed
  live lessons» in the Homework block on the student page. Every lesson in
  «Мої уроки» links «Матеріали уроку» → `/student/lessons/<session>`: the
  lesson words with «＋ Add to My Vocabulary» (`LessonWordsList`), the
  Lesson Board **as the teacher prepared it** (`BoardPicture`, exportToSvg,
  tap = full screen; the class's drawing is still never saved — owner chose
  the prepared board) and the homework.
- `homework` (lesson, `created_by`, `student_id` XOR `group_id`, note ≤ 500,
  `due_at`, `cancelled_at`, `auto` (144); service role only). Old manual rows
  (137, groups too) still show and work.
- The student: «Домашнє» card on `/student` + the main-action card
  (`nextAction` kind `homework`, after an unanswered trial result, before
  tests), `/student/homework` (open first by due date) and
  `/student/homework/<id>`: «Почати» / «Продовжити» → `startHomework` makes
  (or resumes) a session with `student_id` + `homework_id` (one per student
  and homework, unique index) → `/play/<code>` renders `SelfTestPlayer`
  with `homeworkId` (never adaptive): same safe items, answers graded on the
  server into `item_responses`; «Завершити домашнє» → `finishHomework`
  closes it and writes one `live_lesson_results` row per scored activity
  (`homework_id` set), so the map counts it (stage 8). Those rows are left
  out of the tutor's Lesson history and «Мої уроки» (`.is('homework_id',
  null)`, fallback before 137). Only after finishing the result page shows
  the score and every item with «Правильно: …» (`loadHomeworkReview`,
  `components/homework-review.tsx`; pure texts `lib/homework/core.ts`,
  tested). Staff see «Done N of M», each student's score and «Answers»
  (`/tutor/homework/<id>?student=…`). Group homework reaches the group's
  current members (students who left are hidden). Reminders (5в) not yet.
- **Doing it (owner, 2026-12-28):** the player's «Вправи» menu opens any
  activity in any order (`openHomeworkActivity`; answers stay as given
  until the end), «Пауза» → «Продовжити» / «До кабінету», and «Завершити
  домашнє…» works early («Залишилося N завдань», unanswered count as
  wrong; activities never opened write no result). The map test stays
  linear.
- **Attempts (156):** after finishing, «Пройти все ще раз» / «Лише вправи
  з помилками (N)» (`retakeHomework`) open a new session with
  `sessions.homework_attempt` + `config.retake` `{ activities, after,
  counted }` (`lib/homework/attempts.ts`, tested). **The first attempt is
  the result** (lists, «Мої уроки», the score); every attempt shows next to
  it (`AttemptSummary`, student page chips `?attempt=N`, staff «Attempt 2
  · 90% · practice»). A retake writes `live_lesson_results` (so moves the
  map) **only on another Kyiv day** than the previous attempt was finished
  (`retakeCounts`); same day = practice. The review: a score per activity,
  «Усі / Лише помилки», and «Перевірити тему новими завданнями» for coded
  activities with mistakes (`topicChecksFor`: the student has a map, the
  topic isn't firmly known, set D has items left → `startTopicCheck`).

## Listen & Type and recordings (plan stage 12a, 138)
- `listen_type`: students hear a phrase and type it, or build it from tiles
  (`tiles: true` + `extras`). Item `{ text, audio_url?, tiles?, extras?,
  note? }` — `text` = the answer (alternatives with "/"), `note` = for the
  person recording, never shown to students. Line format `phrase | tiles:
  extra, words | note` (`parseListenTypeLine`). Individual only. Graded by
  `isListenTypeCorrect` (`lib/self-test/grading.ts`: punctuation ignored,
  contractions as elsewhere, one letter slip forgiven in a 12+ character
  phrase); production evidence; in `RECORDED_MECHANICS` and `PRACTICE_KIND`
  (can carry a map code). The map has no listening skills yet: code it with
  the grammar / vocabulary skill the phrases train.
- Recordings: public bucket `lesson-audio` (`{owner}/{uuid}.mp3|m4a`, 3 MB,
  never overwritten), `lib/lesson-audio.ts` (`isLessonAudioUrl` — only our
  bucket counts, anything else = no recording). Editor upload per phrase
  (`listen-type/ContentEditor.tsx`, browser → own folder) or
  `PUT /api/lessons/<id>/audio` (admin key; `lib/lesson-import/audio-server.ts`):
  `drive` (the server downloads a Google Drive file shared «Anyone with the
  link»), `audio` base64 or `clear`. **Claude voices the phrases itself with
  ElevenLabs** (owner, 2026-12-25; the Edugine environment carries the key as
  a network secret for `api.elevenlabs.io`, header `xi-api-key`, send
  `proxy-injected`): `POST /v1/text-to-speech/<voice>?output_format=mp3_44100_128`,
  model `eleven_multilingual_v2`. **Vary the voices** (owner, 2026-12-25:
  «щоб не було одноманітно»): per lesson pick 2–3 voices that fit the roles
  and change them from lesson to lesson, mixing accents. The owner approved
  this set: British — Lily `pFZP5JQG7iQjIQuC4Bku` (f), Alice
  `Xb7hH8MSUJpSbSDYk0k2` (f), George `JBFqnCBsd6RMkjVDRZzb` (m), Daniel
  `onwK4e9ZLuTAKqWW03F9` (m); American — Jessica `cgSgspJ2msm6clMCkdW9`,
  Bella `hpp4J3VqNfWAUOO0d1Us`, Sarah `EXAVITQu4vr4xnSDxMaL`, Matilda
  `XrExE9yKIg1WjnnlVkGX` (f), Chris `iP95p4xoKVk53GoZ742B`, Eric
  `cjVigY5qzO86Huf0OWal`, Will `bIHbv24MWmeRgasZH58o` (m), River
  `SAz9YHcvj6GT2YYXdXww` (neutral); Australian — Charlie
  `IKne3meq5aSn9XLyUdCD` (m). **Paid plan since 2026-12-29** (owner: «підписка
  дозволяє»): every voice on the account may be used — also American Roger
  `CwhRBWXzGAHq8TQ4Fs17`, Brian `nPczCjzI2devNBz1zQrb`, Adam
  `pNInz6obpgDQGcFmaJgB` (firm, announcements), Bill `pqHfZKP75CvOlQylNhV4`
  (old), Liam `TX3LPaxmHKxFdv7VOQHJ`, Callum `N2lVS1w4EtoT3dr4eOWO` (m),
  Laura `FGY2WhTYpPnrIDTdsKH5`, Hope `tnSpp4vdxKPjI9w0GnoV` (f); British
  Alexander Kensington `mZ8K1MPRiT5wDQaasg3i` (m); and two library voices
  added on the owner's word: **Ranbir** `2iAXJEMO2o0PqUHzvZwQ` (Indian, m) and
  **Louisamay** `t6WJWTYTryhcQnrBHdCr` (Irish, f). Concurrency 2.
  **Other accents** (owner agreed, 2026-12-29): only where the situation
  calls for them — Indian for work calls, colleagues in another office, IT
  support, business courses; Irish for travel (B&B host, guide, locals).
  A2: none (British / American, Australian Charlie at most). B1: now and
  then, a secondary character whose lines don't carry most answers. B2 and
  business courses: more often. At most one such voice per recording. Add
  a library voice only on the owner's word.
  **Listening in A2 / B1 lessons** (owner, 2026-12-29: «не в кожному
  уроці»): one listening activity where listening is natural for the topic
  (a call, voice message, announcement, interview, podcast), not where a
  Dialogue Path or Case Study already covers the situation or the lesson is
  a debate. Done: 19 A2 + 19 B1 lessons.
  `voice_settings.speed` 1.1 for «a bit fast». Then `audio` base64 (dry run first, re-read after). The
  owner checks by ear: this session can't open the bucket. First lesson
  voiced: «Shopping for Clothes» activity 6 (Lily, George). The Drive route (owner records,
  files `A<activity>-<item>.mp3`) stays as a fallback. A PUT with `lines`
  drops recordings; `items` keeps them.
- Live: `ListenTypePlayerPanel` (`AudioPlayButton`: «Listen» → «Pause» →
  «Resume» / «Again», ↺ «From the start», speed «🐌 0.75× | 1×» — one
  compact row (owner, 2027-01-01: the controls were too big); the speed
  changes where the recording is, never restarts it
  (owner, 2027-01-01); autoplay once per phrase; **one recording at a time and a recording
  never starts by itself twice** — `lib/sound/recording.ts`, tested:
  `takeTurn` stops the other one, `claimAutoplay` guards 10 min (once a
  lesson), a remount at once releases it, and a player remounted mid-play
  goes on from where it was (`handOff` / `takeHandOff`, 1.5 s; owner,
  2027-01-01: a clip started over while the student answered); owner, 2027-01-01, Dialogue Path reactions restarted on
  every re-render — key audio effects by the URL, never by an item object) and `ListenTypeHostPanel` (generic quiz
  panel; phrases with no recording listed on top to read aloud). Tests and
  homework: `toSelfTestActivity` sends only `audio_url` (+ shuffled tiles),
  never the phrase; items with no recording are left out
  (`itemCountsForScore` in `lib/homework/core.ts` keeps homework totals in
  step). Next exercises: plan stage 12.
- **Listening Quiz (`listen_quiz`, 139):** a recording (dialogue,
  announcement) + questions. Item `{ question, options (2–6), correctIndex,
  audio_url?, script? }`; the item with `script` starts a recording, the
  next ones up to the next `script` are its questions and carry the same
  `audio_url` (the editor and `PUT …/audio` set it on the whole clip —
  `clipItemIndexes`, `lib/mechanics/listen-quiz/core.ts`, tested). Line
  `script: A: … / B: … | Question? | *right | wrong`, then `Question? | …`.
  **One clip per recording** (owner, 2027-01-01): more questions on the same
  dialogue (e.g. a gap-fill after the comprehension questions) just follow
  on the same clip — never a second `script:` with the same dialogue, or the
  recording starts over in the middle of the student's listening.
  `script` never reaches students (the play page doesn't map it; host page
  does: shown to read aloud when there is no recording). Options shuffled
  per student (live: seeded; tests: `choices` with stored index). Graded
  `choice === correctIndex`, recognition evidence, in `RECORDED_MECHANICS`
  and `PRACTICE_KIND`. Tests / homework: the clip plays by itself only on its
  first question (`clip_first`); in homework it sits above the question card
  (`ClipPlayer`, keyed by the recording), so answering doesn't stop it. Dialogues (owner, 2026-12-25): **one voice
  per character** for the whole dialogue (Assistant = Lily every line,
  Customer = Eric every line); two characters never share a voice. Voiced
  line by line (one ElevenLabs call per line, in that character's voice),
  joined with ffmpeg.
- **Listen & Choose (`listen_choose`, 140):** a short phrase, pick what was
  heard (look-alikes) or its meaning / reply. Item `{ text, options,
  correctIndex, question?, audio_url?, image_url? }`; line `phrase | look-alike
  | look-alike` (phrase = right) or `phrase | *right | wrong`. Shares the live
  panels with Listening Quiz (`ListenQuizPlayerPanel` / `ListenQuizHostPanel`,
  no question → «What did you hear?», `script` = `text` for the host), the
  grading (`choice === correctIndex`) and the test / homework branch.
- **Listen & Match (`listen_match`, 141):** item `{ text, match?, audio_url? }`
  (`matchTarget` = match, else text; line `says | match`). Tests / homework:
  numbered recordings («Запис N», `RecordingStrip`) + `MatchCard` with
  `mechanic="listen_match"`, graded with the Speed Match HMAC tokens
  (`matchToken`; at least 2 recorded items, else skipped). Live:
  `ListenMatchPlayerPanel` — recordings one by one, the pool of words
  shrinks but never below 3 (`matchPool`: words still to come + earlier
  ones; owner, 2026-12-25: the last one must still be a choice); host `ListenQuizHostPanel` (options = every target, choice =
  item index).
- **Student view for listening (owner, 2026-12-25):** the host's «Student
  view» phone shows Listen & Type / Listening Quiz / Listen & Choose /
  Listen & Match as the student's screen (`ListeningStudentPreview`,
  `listen-quiz/listening-sheet.tsx`; blocks from `sheetBlocks`): ‹ › through
  the tasks, recordings playable (the phone is interactive only for these),
  the right option marked, the script under it for the host.
- **«Next →» after each answer (owner, 2026-12-28):** live listening
  panels (Listen & Type, Listening Quiz / Listen & Choose, Listen & Match)
  call `useIndividualQuiz(props, { manualNext: true })`: the result and the
  right answer stay until the student presses «Next →» (`QuizNextButton`,
  focused, Enter works; «Finish» on the last). Other quizzes still move on
  after 2 s.
- **Own group «Listening» (142, owner 2026-12-25):** the four listening
  mechanics are in skill category `listening` (Headphones, cyan; after
  Knowledge Check) — `skill-categories.ts`, each `index.ts`, the colour maps
  of the catalogue and the new-activity form, and the `mechanics` rows (142).
  A new listening mechanic goes there too.
- **Pictures for listening (no migration):** `image_url` (lesson-images
  bucket, `isLessonImageUrl`) on a Listen & Choose item or on a Listening
  Quiz clip's first question (shown with all its questions — the live panel
  looks back to `clip_start`, tests use `clipStarts`). Editor
  `ImageUploadField`; API `PUT …/image` with `item` (`ITEM_IMAGE_MECHANICS`).

## «Watch again» for videos (owner, 2026-12-29)
- An exercise made from a video carries it in `lesson_activities.config.videoUrl`
  (no migration; `lib/mechanics/activity-video.ts`, tested: YouTube only, never
  on Reading / Video or the board). `WatchAgain` (`components/play/watch-again.tsx`,
  folded, loads the video when opened) shows above the task in `PlayerView`, the
  homework `SelfTestPlayer` («Переглянути відео ще раз», `activityVideos`) and the
  host page. Set in the activity's Settings («Video to watch again») or
  `PUT /api/lessons/<id>/activity-video`; the export shows `video_url`.
- Reading / Video: once the discussion or the True / False cards start, the
  student's screen gets «Watch again» for its own video.
- Writing lessons from Academy videos: the exercise after a video keeps the
  video's exact text and keys, and carries the video.

## Odd One Out, Word Formation, Rephrase (154, owner 2026-12-26)
- In place of the plan's 12д games (owner agreed: Hangman / Memory /
  Spell It add little, Crossword is costly; these train what the map
  checks). All individual, Knowledge Check, generic quiz host panels.
- `odd_one_out`: `{ options (3–6, different), correctIndex, explanation? }`,
  line `w | w | *odd | w | why: …`; tap the odd one, «why» shown after;
  recognition. The teacher asks students to explain.
- `word_formation`: `{ sentence (one ___), base, answer }`, line `sentence
  | BASE | form/alt`; production. `rephrase`: `{ original, keyword,
  sentence (one ___), answer }`, line `first | KEYWORD | second with ___ |
  words/alt`; every accepted answer must contain the key word
  (`answersUseKeyword`); production. Both graded with
  `isFillTheGapBlankCorrect` (spelling counts, contractions either way),
  share `GapSentence` (`word-formation/gap-sentence.tsx`, an inline input
  at ___), the player / host panels in `word-formation/` and are in the
  report's typed answers.
- Editors: the shared `components/tutor/simple-items-editor.tsx` (a few
  text fields per item; Odd One Out's words as «a, b, *odd, c»). Tests /
  homework never get `correctIndex`, `explanation` or `answer` (tested,
  `odd-one-out/word-exercises.test.ts`). Live pages map `base`,
  `original`, `keyword`.

## Dialogue Path (158, owner 2026-12-29)
- `dialogue_path` (Knowledge Check, individual; live lessons, homework and
  tests): a conversation the student steers. Items in order: steps `{ key?, scene?, speaker, line, choices: [{
  text, quality: best|ok|poor, reaction?, go? }], tip? }` (2–4 replies, ≥ 1
  best) and endings `{ key?, ending: good|ok|poor, title, line }`. A reply
  goes to the next step (endings skipped) or `go` = a later item's key
  (forward only; `dialoguePathProblems` refuses a broken jump in the import
  and warns in the editor). Mood from 50: best +20, ok +5, poor −20; when the
  steps run out the mood picks the ending (≥ 70 good, ≥ 40 ok;
  `endingForMood`, nearest tone if missing). All in
  `lib/mechanics/dialogue-path/core.ts` (tested). Line `[#key] [scene: … |]
  Speaker: line | *best => reaction | ~ok | poor -> key | tip: …`, ending
  `[#key] end good | Title | text`.
- Student (English): **a start card first** (owner, 2027-01-01) — the first
  step's scene, «You're talking to: <speaker>», how replies move the mood and
  the ending, «Start the conversation →» (`pathIntro`); then chat bubbles,
  replies shuffled per student, the reaction after 0.7 s, then **the conversation goes on by
  itself** (owner, 2027-01-01: no «Continue» between the reaction and the
  next line): the next line and its replies (or the ending) follow once a
  recorded reaction ends, else after time to read it (`reactionPauseMs`);
  the verdict sits **under the student's own reply**, at once (owner,
  2027-01-01: not between the other person's lines) — a small «✓ Great
  reply / OK reply / Not the best reply» chip under every reply, and under
  the latest one also «Better: …» and the tip; «Step 3 of 6»
  (`stepLabel`; no total when a reply jumps) and «<speaker>'s mood» with a
  face and bar; the ending card with «Great replies X of Y» and «Review your
  replies» (every reply, the better one and the tip where it wasn't best). Score = best replies. Broadcasts `question_answer`
  with `questionIndex` = the step's item index and `quizAnswer { choice,
  quality, mood }`; the host rebuilds each route from those
  (`DialoguePathHostPanel`: Finished / Great replies % / Hardest step on
  top; «What the class chose» per step with counts and % bars, a step where
  ≥ 2 answered and under half chose the best reply is marked «Discuss» with
  the tip (`stepStats`, `stepsToDiscuss`); per student the mood face, the
  route folded into coloured dots, the ending).
  **Voice every reaction too** (owner, 2027-01-01: a reaction without sound
  next to a voiced line confuses): the speaker's voice, `PUT …/audio` with
  `choice`. Done for the A2 lessons 4, 9, 10, 13. Live pages map `dialogue` (`dialogueOf`).
  Editor = one textarea per line (`dialogue-path/ContentEditor.tsx`).
  **Homework / tests**: the steps in order, one item each (no jumps,
  endings, reactions or tips; `toSelfTestActivity` sends speaker + line,
  scene, recording and shuffled replies with stored index — never the
  quality, tested). Graded: the chosen reply is `best`; recognition
  evidence, in `RECORDED_MECHANICS` and `PRACTICE_KIND` (can carry a map
  code); endings don't count (`itemCountsForScore`).
  **Recordings** (owner, 2026-12-29): `audio_url` on a step = the speaker's
  line (autoplays live and in homework); `choices[].audio_url` = that
  reaction (autoplays when it appears, live only). `PUT /api/lessons/<id>/audio`
  `{ activity, item, audio }` sets the line, `+ "choice": 2` the reaction.
  One voice per speaker for the whole dialogue (as Listening Quiz). The
  editor keeps recordings when a line is re-saved unchanged
  (`keepDialogueAudio`); an import with `lines` drops them, `items` keeps.
  Writing one: **a reaction never repeats or pre-empts the speaker's next
  line** (owner, 2027-01-01: «Oh, good. I'd like to speak to Ms Bondar» and
  then «Can I speak to Ms Bondar?») — react to the reply («Oh, good. Thank
  you.»), let the next line carry the content, and read each reply →
  reaction → next line aloud; 4–7 steps, every reply natural English (the poor one rude /
  too direct / unclear, not a grammar mistake), reactions in character, one
  or two jumps at most, three endings.

## Case Study (159, owner 2026-12-29)
- `case_study` (Discussion & Speaking, shared; live lessons only, not
  scored, not in homework / tests): a work situation the class solves in
  stages. Items: one case first `{ kind: 'case', title, situation, facts?,
  role? }` and 2–6 stages `{ kind: 'stage', title, task, phrases?, tip? }`
  (`tip` = for the teacher; the play page drops it — `casePartOf(data,
  true)`). Line `case: Title | situation | fact: … | role: You are …`, then
  `Title | task | phrases: a; b | tip: …` (`parseCaseStudyLine`;
  `caseStudyProblems` — one case first, 2–6 stages — refuses in the import,
  warns in the editor). All in `lib/mechanics/case-study/core.ts` (tested).
- Live: state `{ kind: 'case_study', open, notes[participant][stage],
  names, spotlight, finished, timerEndsAt? }` in `shared_activity_state`
  (`initCaseStudyState`, restored on reconnect on both sides). **`open` starts
  at 0 = reading** (owner, 2027-01-01: «зручніше й зрозуміліше»): students see
  only «How it works», their role and the case; the host's «Start stage 1 →»
  opens the first stage. Students (`CaseStudyPlayerPanel`, English): a stage
  bar «Stage 2 of 4», the role in its own plate (always visible), then **tabs**
  (owner, 2027-01-01: students flip between the conditions, the task and
  the phrases) — «The case», «Task N» (opens by itself on a new stage),
  «Phrases» (chips add the phrase to the notes), «Earlier» (past stages with
  their notes, «All stages» after the end) and «?» (how it works); one part
  on screen at a time, wrapping on narrow phones, and **the notes box for
  the open stage stays under the tabs** whatever is shown (sent as
  `case_study_note` 0.7 s after typing stops / on blur); later stages are
  one locked row. The host merges notes (`withNote`: open
  stages only, ≤ 600 chars) and rebroadcasts `case_study_state_update`.
  Host (`CaseStudyHostPanel`): the case (open while reading and on stage 1),
  stage tabs, the stage's facts and tip, a **stage timer** (3 / 5 / 7 / 10 min,
  `withTimer`, the pill `CaseTimerPill` on every screen; cleared on the next
  stage / finish), every note with «Show to class», «Not yet: …» (online
  students with no note, `silentOf`), «Open next stage →», «Finish case»,
  then «Next activity →». Host steps «Read the case» (open 0) / «Next
  stage», tip `case_study:shared`, Teaching Lab entry, preview.
- Writing one (owner, 2027-01-01: all the conditions up front): put every
  fact in the case, not in `info:` — keep `info:` for a twist that really
  arrives later. B2–C1 / business lessons; a situation with numbers and a
  real decision, 3–4 stages (understand the problem → weigh options →
  decide → present), 3–5 phrases per stage from the lesson's language.

## Complete the Chat (plan stage 12г, 153, owner 2026-12-26)
- `complete_chat` (Knowledge Check, individual): a short messenger chat
  (`ChatView`, `complete-chat/chat-view.tsx`: others left with the name,
  the student's own «You» messages right); the student gives the next
  reply — picks it (`options` + `correctIndex`, shuffled per student) or
  writes it (`answer`, alternatives with "/"; only for short set replies —
  free answers can't be graded). Item `{ chat: [{ name, text, me? }],
  options, correctIndex }` or `{ chat, answer }`. Line `Name: msg / You:
  msg / Name: msg | *right | wrong` or `… | write: reply`
  (`parseCompleteChatLine`, tested).
- Graded: choice === correctIndex, or `isListenTypeCorrect` for the
  written reply (answer `{ choice, text? }`); recognition evidence, in
  `RECORDED_MECHANICS`, `PRACTICE_KIND` and the report's typed answers.
  Live: `CompleteChatPlayerPanel` / `CompleteChatHostPanel`; the live pages
  map `chat` and `answer`. Tests / homework: the chat + shuffled `choices`
  with stored index, never the right reply (tested). Editor
  (`complete-chat/ContentEditor.tsx`, «What students see» next to it),
  preview, host tip, Teaching Lab.

## Label It (plan stage 12в, 152, owner 2026-12-26)
- `label_it` (Knowledge Check, individual): one picture, numbered points;
  students name the pulsing point — pick the word from the bank (the
  picture's words + `extras`) or type it (`type`). Owner's choice: Label It
  only, **no Picture Quiz** (a picture per item is too many to upload; one
  picture gives 8–12 words). One item = one point `{ text, x, y }` (x / y in
  % of the picture); an item with `new_picture` (and always the first)
  starts a picture and carries `image_url` (lesson-images bucket), `type`,
  `extras` for all its points (`labelItPictures`, `pointOf`,
  `pictureStarts` in `lib/mechanics/label-it/core.ts`, tested). Line `word
  | x, y | new | type | extra: a, b`.
- Editor (`label-it/ContentEditor.tsx`): upload the picture, click on it to
  add a point, «Move» + click to move one; deleting a picture's first
  point moves the picture to the next. `PUT /api/lessons/<id>/image` with
  `item` sets the picture of that point's picture (`ITEM_IMAGE_MECHANICS`).
  Shared `LabelPicture` (`label-it/picture.tsx`) draws the picture + points
  everywhere (player, host, tests, preview, editor).
- Graded with `isListenTypeCorrect`; **recognition** evidence (both
  versions; per-mechanic kinds), in `RECORDED_MECHANICS`, `PRACTICE_KIND`
  and the report's typed answers. Live: `LabelItPlayerPanel` /
  `LabelItHostPanel` (the picture with every answer on top, then the quiz
  panel); the live pages map `label_point` (`labelPoint`). Tests / homework:
  the picture, all points, the asked point and the shuffled bank (pick
  version) — never the word (tested).

## Translate It (plan stage 12б, 151, owner 2026-12-26)
- `translate_it` (Knowledge Check, individual): students see a sentence in
  their own language and build it in English from tiles (the answer's words
  + `extras`), or type it (`tiles: false`). Item `{ source, text, extras?,
  tiles?, note? }` — **`source` is localizable** (owner: «заклади
  можливість пізніше зробити локалізацію»): `{ "uk": "…" }` by language
  code, add `pl`, `de`… later without a migration; read it only with
  `sourceText(source, lang)` (`lib/mechanics/translate-it/core.ts`: the
  language, else `uk`, else any; tested). `text` = the English (alternatives
  with "/"), `note` = for the teacher, never shown. Line `sentence | English
  | extra: a, b | type | note` (`parseTranslateItLine`; after the second
  column any order).
- Graded like Listen & Type (`isListenTypeCorrect`); production evidence;
  in `RECORDED_MECHANICS`, `PRACTICE_KIND` (can carry a map code) and the
  report's typed answers. Live: `TranslateItPlayerPanel` /
  `TranslateItHostPanel` (generic quiz panel); the play and host pages map
  `source` already localized. Tests / homework: `toSelfTestActivity` sends
  the source sentence + shuffled tiles, **never `text`** (tested).
  Editor `translate-it/ContentEditor.tsx` (keeps other languages on save),
  lesson preview, host tip, Teaching Lab entry.

## Use the Word (143, owner 2026-12-25)
- Split off from Word Cards: Word Cards = flashcards (word → meaning, flip,
  «Knew it / Didn't know»); **Use the Word** (`use_the_word`, Discussion &
  Speaking) = a word / phrase + a speaking task, answered **aloud**, «Done
  → Next», not scored, individual. Item `{ word, task }`, line `word | task`
  (`lib/mechanics/use-the-word/core.ts`, tested; `fromWordCard` maps
  `{front, back}`). Live: `UseTheWordPlayerPanel` (reuses the
  `word_cards_progress` event for the host's «Student sees»),
  `UseTheWordHostPanel`. Not in tests / homework (not in
  `RECORDED_MECHANICS`). Write speaking tasks with a word as Use the Word,
  never as Word Cards.

## Schedule (146, owner 2026-12-25)
- **Coordinators / admins set the timetable** on `/school/schedule`
  («Schedule» in the school header; `components/school/schedule-manager.tsx`
  → `createScheduleSlots` / `deleteScheduleSlot` in
  `lib/actions/schedule.ts`, `canManageStudentGroups`): for a group or one
  student, with the teacher (school staff, `isSchoolStaffId`), either
  **weekly** (several days at once, start and end time chosen by the
  coordinator, optional start date) or **one lesson** on a date (a slot with
  `starts_on = ends_on`, `isOneOff`). Kyiv time. Tables `schedule_slots`
  (one row per weekday) and `schedule_lessons` (one date: planned lesson /
  cancelled — for the next stages), service role only.
- Pure rules `lib/schedule/core.ts` (tested): Kyiv ↔ UTC (`kyivToUtc`, DST
  safe), `occurrences` / `upcoming`, `canStartNow` (30 min before → the
  end), `slotProblem`. Loader `lib/schedule/server.ts` (`loadSlots` by
  tutor / student (own and group slots) / all; a group's members = its
  current ones, «left» skipped).
- **The teacher:** «Schedule» in the tutor menu (coordinators / admins, or a
  teacher with slots) → `/tutor/schedule`: next two weeks by day, each with
  the group's members, a lesson picker (`scheduleLessonOptions`: own
  lessons, shared school programs, and — school staff — every school
  lesson; no tests / homework) and **Start** (`startScheduledLesson`:
  checks the slot is theirs, the date, `mayStartLesson`; creates the live
  session and invites the group / student at once, then the host page).
  146 lets a school teacher read a school lesson while hosting it
  (`my_hosted_school_lesson_ids`, SELECT-only policies, both host and owner
  school staff). Dashboard: «Next lesson» card above the three cards.
- **The student:** «Наступний урок: <день>, 15:00–16:00» on `/student` under
  the live lessons (hidden while a lesson is live).
- **Programs and what to teach (147, owner 2026-12-25):** the coordinator
  gives a group or a student a school program («Programs» on
  `/school/schedule` → `assignScheduleProgram`; `schedule_programs`, one
  per group / student). **Group lessons always follow the group's
  program**; a student's own lessons are their own slots. A program lesson
  **counts as done once it happened**: a session of it where at least half
  of the current members (≥ 1) have results (`doneLessons`,
  `lib/schedule/plan-core.ts`, tested) — a lesson that didn't happen
  (holiday, break) stays next. The teacher can **Skip** the next lesson
  (`skipProgramLesson`, `program_skips`; «Undo the last skip»). Order:
  modules by position, then lessons in no module (`programOrder`).
  «Next two weeks» on `/school/schedule`: the coordinator may pick the
  lesson for a date (`setPlannedLesson` → `schedule_lessons.lesson_id`),
  else «Teacher chooses».
- The teacher's lesson card (`components/tutor/schedule-lesson-card.tsx`;
  owner, 2026-12-25): **one main lesson** on top with Start — the
  coordinator's planned lesson for the date, else the program's next one
  (Skip there) — and «Other options» below (the program lesson when the main
  one is planned, wishes, from the map, «Any other lesson…»). Picking an
  option puts it on top as «Your choice» with «Back to the main lesson».
  Suggestions (`loadPlans`, `lib/schedule/plan.ts`), in order: «Planned by the school», the program's next lesson («lesson N of
  M», picked in advance, Skip), students' wishes (open `learning_wishes`:
  the wished lesson, or a school lesson coded with the wished topic), «From
  the map» (the topics most members have border / fading →
  school lessons coded with them, `weakTopics` / `lessonsForTopic`, not done
  yet); then any lesson in the picker. The chosen suggested lesson shows its
  cover (or «No photo»), its module of the program, level and up to three
  map skills it trains — names only, never codes (`LessonInfo`). Above the
  suggestions: «Previous lesson: <title> · date» — the latest lesson that
  happened with them (`lastLesson`, same half-the-group rule), «Results →»
  when the viewer hosted it.
- **Trial lessons in the timetable (owner, 2026-12-25):** a trial request
  with status «scheduled», `scheduled_at` and a tutor is a one-off lesson of
  `TRIAL_MINUTES` (60; no length is stored) — `loadTrialLessons`
  (`lib/schedule/trials.ts`). Still set on the trial requests table. It shows
  in the tutor's Schedule (pseudo slot `trial-<id>`, «Trial lesson» badge,
  main lesson = the first suggestion for the student's weak topics / wish,
  no program; Start = `startTrialLesson`: the trial's tutor or a coordinator,
  from 30 min before, invites the student), the dashboard's «Next lesson»,
  the Schedule menu link, the coordinator's «Next two weeks» (read-only
  row) and the student's schedule.
- **The student's schedule:** «Розклад» on top of `/student/lessons`
  (`components/student/student-schedule.tsx`, `loadStudentSchedule`):
  «Щотижня: Пн 15:00–16:00 · група» and the next two weeks, the trial lesson
  marked «Пробний урок»; the home's «Наступний урок» card links there.
- **«Перенесено» (owner, 2026-12-25: no «cancel», no new dates):** «Moved»
  on the teacher's card and the coordinator's «Next two weeks»
  (`components/schedule/move-lesson.tsx` → `setLessonMoved`; the
  coordinator or the lesson's teacher; «Not moved» undoes) = this time the
  lesson won't take place, the timetable goes on as usual. Stored as
  `schedule_lessons.cancelled` (146, no extra migration); `loadOccurrences`
  (`server.ts`, pure `markMoved`) flags it everywhere: struck through for
  staff, «Перенесено» in the student's «Розклад», no Start, skipped by the
  «Next lesson» cards. It never happened, so the program's lesson stays
  next. To make it up the coordinator adds a one-off lesson.
- **«Didn't take place» (owner, 2026-12-25):** timetable lessons of the last
  7 days, not marked «Перенесено», where no student of theirs has a live
  result in a session that started within the lesson's time (30 min before
  → end; any host counts) — `pastOccurrences` / `notHeld` (`core.ts`,
  tested), `loadNotHeld` (`server.ts`). Amber block on top of
  `/school/schedule` (with the teacher; «Moved» — coordinators / admins
  only for past dates) and of the teacher's `/tutor/schedule` (no button:
  the teacher can't hide it). Such a lesson never happened, so the
  program's lesson stays next; a make-up = a one-off lesson.
- **Pause (148, owner 2026-12-25):** on `/school/schedule` «Groups and
  students» each row has Pause (optional «Until» date, inclusive — lessons
  come back by themselves after it; no date = until «Resume») / Resume
  (`setSchedulePaused`, coordinators / admins; `schedule_pauses`, one per
  group / student, from today, service role only). `SlotView.pause`; a
  one-student slot whose student is «Paused» / «Left» (133 status) counts as
  paused for good. `pausedOn` / `pauseActive` (`core.ts`, tested);
  `loadOccurrences` / `loadNotHeld` skip paused dates, so those lessons show
  nowhere and never count as «didn't take place». «Paused» / «Left»
  students are left out of group lessons (members, invites). The weekly grid
  dims paused slots («Paused» / «Paused till …»).
- **Requests to move a lesson (163, stage 15є, owner 2027-01-02):** a
  student of the lesson («Попросити перенести» in their «Розклад») or its
  teacher («Ask to move» on the lesson card, next to «Moved») asks to move
  one date, with an optional reason and a time that suits
  (`components/schedule/move-request-button.tsx` → `requestMove`,
  `lib/actions/move-requests.ts`: the slot's teacher or a current member,
  a coming date). `move_requests` (slot, date, by_role student / teacher,
  status new → moved / declined; one open per person and date; service
  role only). Today shows «Requests to move a lesson» (+ a «Move requests»
  tile): «Mark moved» (`resolveMoveRequest` → `setLessonMoved`, closes every
  open request for that date), «Make-up lesson →» (the group / individual
  card, to add a one-off lesson), «Decline». The person sees «Запит на
  перенесення надіслано» / «Перенесено за вашим запитом» / «Перенести не
  вийшло — урок у силі» (`myMoveRequests`, pure
  `lib/schedule/move-requests-core.ts`, tested). Before 163 nothing shows
  and sending says «Run migration 163 first.».
- Next: reminders.

## EnGlobal design: light and in the logo's colours (owner, 2026-12-29)
The platform moves from bright violet to the EnGlobal logo's colours on a
light grey page, like EnGlobal Academy: calm, corporate, also fine for
private students. Stages, one PR each: 1 marks and colour tokens → 2 public
pages → 3 cabinets → 4 live lesson and homework (`/play`).
- Done: 1 (marks, tokens), 2 (public pages: `/`, `/teachers`, `SiteHeader`
  light by default, `/start*`, `/test/<slug>`, `/play` join, `/invite`,
  auth pages, 404 — light grey page, white cards, `bg-brand-600` buttons,
  `text-ink` headings; closing blocks `bg-ink`)., 3 (cabinets: student, school,
  tutor, lesson library / editor — violet / indigo / purple → `brand-*`,
  fuchsia → `lilac-*`; dark sidebars are `bg-ink` with `white/10` lines).
  The landing screenshots `live-lesson.webp` (teachers) and
  `next-steps.webp` (students) were re-rendered in the new colours on
  2026-12-30 (a temporary dev-preview page with the real components and
  demo data, 2× then resized; the pages' `width` / `height` match the
  files); `map.webp` is the star map, dark on purpose.
  The host's live page (`SessionHostView` root) carries `play-brand`, so
  the mechanics' host panels, still written in violet, show the brand
  blue.
- Tokens in `app/globals.css`: `brand-50…950` (logo blue #00A8D0; buttons
  `bg-brand-600` #0089AD so white text reads), `lilac-*` (soft surfaces and
  tags), `sun-*` (the warm accent: «new», progress, the next step), `ink`
  #3E454A / `ink-soft` (text), `surface` #F3F5F7 (page; cards stay white).
  New or redesigned screens use these, not violet / purple / indigo.
- Keep right / wrong / hint colours readable on light: dark text shades
  (emerald-700, rose-700, amber-700) on pale fills, never 300/400 text.
- The star map stays dark on purpose.
- **No `font-black`** (owner, 2027-01-01: Geist at 900 with tight
  tracking reads like a poster face): headings, titles and big numbers use
  `font-bold` (or `font-extrabold` at most), normal tracking.
- **Live lesson theme switch** (stage 4): light by default, a light / dark
  toggle next to the sound button, always visible; the student's choice is
  remembered and used for the next lessons. Panels move to light a few per
  PR; a panel not yet checked on light keeps the dark look.
  How (4a, 2026-12-30): the panels stay written in dark classes; the
  student's `<main>` in `PlayerView` gets `play-light`, a scope in
  `app/play-light.css` (**generated** by `scripts/design/gen-play-light.mjs`,
  never edit it by hand) that remaps Tailwind's colour variables: slate
  flipped, white → ink, violet / purple / indigo → brand, feedback colours
  300/400 → 700 and 800/900 tints → pale; exact `bg-*-500…700` /
  `from-*-500…700` get white text back. `play-brand` (always on) turns
  violet into brand in the dark theme too. A part already drawn for a light
  page (the Lesson words window) carries `play-keep`. Store
  `lib/play/lesson-theme.ts` (`useLessonTheme`, localStorage
  `edugine-play-theme`, `isLightNow`, tested) and `PlayerThemeToggle`.
  Checked on light (`LIGHT_READY_MECHANICS`; a mechanic id = every mode,
  `mechanic:mode` = that mode only): Multiple Choice and True / False
  (individual), Complete the Chat, Sentence Builder, Find the Mistake, Odd
  One Out, Translate It, Word Formation, Rephrase, Listen & Type, Listening
  Quiz, Listen & Choose; 4c: Word Choice, Word Bank, Sorting, Sequence
  (individual), Fill the Gap, Speed Match, Swipe Battle, Dialogue Path,
  Listen & Match, Word Cards, Use the Word; 4d: Talk Time, Story Builder,
  Speaking Challenge, Taboo, Reading / Video, Case Study; 4e (2026-12-30):
  Debate Roulette, Elevator Pitch, Speed Debate, the simulations (Hidden
  Role, Mission Briefing, Drama Event, Roleplay Quest, Jigsaw, Predict &
  Verify), Correct the Mistake, Label It, votes and every shared mode —
  so every student panel but the Lesson Board; plus the join / waiting /
  between-activities / end screens. Game objects that are dark on purpose
  (the Debate Roulette slot reel, the Drama Event board) carry `play-keep`.
  The board stays dark. A new mechanic stays dark until it is checked and
  added to the set. Shared / speaking panels read their
  state from `shared_activity_state`: the dev-preview injects a fake state
  (built like `lib/actions/sessions.ts` does) through a temporary hook on
  the `useState`s. Timer rings use theme variables
  (`var(--color-violet-600)` etc. in `style`), never literal hex, so they
  follow both themes.
  To add a panel: screenshot it light and dark (a temporary dev-preview
  page rendering `PlayerView`), answered too, then add it to the set.
  The board and unchecked panels stay dark.
  **Homework and the map test (4b):** `SelfTestPlayer` and
  `AdaptiveTestPlayer` (homework, map test, «Перевірити») follow the same
  choice, every exercise type at once (one `ItemCard`), with the toggle
  bottom left (`pb-14` keeps the hint clear of it). `ReadingPaper` carries
  `play-keep` (it is white paper on both themes). A saturated button with
  no text colour of its own gets white from the scope (zero specificity).

## School cabinet design (2026-12-25, owner: intuitive, stylish, modern)
- **Stage 15а menu (owner, 2027-01-02: «щоб не заплутаний, а все просто»;
  sales and coordination in one cabinet; supersedes the two menus below):**
  one short list for both roles — Today (`/school`) · **Воронка**
  (`/school/funnel`, new-trials badge) · Companies · Groups & individuals
  (`/school/groups`) · Students · Teachers (coordinators too, 15д) and
  Packages (admins) · Reports last (owner) —
  then «More»: Courses (`/school/programs`), Schedule (until its work moves
  into the group / individual cards), **Акаунти** (`/school/accounts`), Map
  coverage; coordinators also get «My lessons» (tutor cabinet) there. No
  «Sales» group: **Today is the inbox** — a «Trial lessons» block first (new
  requests, waiting for a call, trial lessons today) with a button to
  `/school/funnel#trials`, then «Didn't take place» (`#not-held`), today's
  lessons; stat tiles count those inbox items. Admins keep the folding
  Teaching / Content / Admin groups below. Plan: `docs/plan-improvements.md`
  stage 15.
- `components/school/school-shell.tsx`: a grouped sidebar like the tutor
  cabinet's (drawer on phones). **Two menus** (owner, 2026-12-25: «ми мали
  зробити меню тільки адміну» — coordinators and tutors keep theirs):
  **coordinators** — Today (Home, Schedule, Trial lessons with the
  new-requests badge), People (Students, Groups, Companies, Users), Teaching
  (Programs → `/school/programs` Teacher programs, Report, Map coverage when
  allowed, Lessons → the tutor cabinet), plain headings, no folding; on
  `/tutor/*` they get the tutor menu (with «School»). **The admin** —
  Home on its own above the groups, then Coordination (Schedule, Students, Groups, Companies, Report, Teacher
  programs, Users), Sales (Trial lessons, Packages), Teaching (Dashboard, My
  schedule, Lesson history), Content (My Lessons, My Programs, Activities, Map
  coverage; Lesson generator, Studio — the owner's account), Admin (Control
  room, Teachers, API keys; Platform — the owner's account); Settings by the
  name; groups start folded and change only on a click (owner, 2026-12-25:
  «моє меню пригає»): open groups live in the cookie `school-menu-open`,
  read on the server by `StaffShell`, so every page renders the menu as
  left, and nothing opens by itself — not even the open page's group; the same menu on `/tutor/*` (`StaffShell bare` from
  the tutor layout, admins only). Badge count read in `StaffShell`
  (`components/school/staff-shell.tsx`). The tutor sidebar is unchanged
  (no folding).
- **The admin's cabinet** (owner, 2026-12-25): the sidebar's **Admin** group
  (Control room, Teachers, API keys, Platform for the owner) plus the admin-only items
  in Sales / Content (above). The owner's account is `isPlatformOwner`,
  `lib/auth/owner.ts` (the address `/admin` and `/studio` check).
  **Control room** `/school/admin` (`canManageSchoolTutors`) = what an admin
  has to do now; a section shows only when it has rows, else «All clear»:
  new tutors (14 days, not Englobal) → Users; school teachers added but never
  signed in → Teachers; lessons without map codes (6 + «Edit →») → Map
  coverage; test items with typed wrong answers to review → the report. The
  school home shows admins one line when tutors signed up this week → Control
  room.
- `/school` is a «today» home: greeting, four stat cards (lessons today,
  didn't take place, new trial requests, waiting for a call), today's
  lessons (timetable + trial lessons; moved ones struck through), the trial
  lessons card with the newest requests, «Didn't take place». The trial
  requests / results tables and the funnel are in «Воронка», the Users
  table and the public tests in «Акаунти». Actions
  revalidate `/school` as a layout.

- **Built for a big school** (owner, 2026-12-25: «a coordinator may have
  100 groups»): `/school/schedule` shows one section at a time — tabs Next
  two weeks (grouped by day, `<details>`, the first two days open) / Every
  week / Groups and students / + Add to schedule (`?view=`) — under a filter
  (name, teacher, company: a group matches when any member works there) that
  scopes every tab and the trial lessons. «Didn't take place» shows 5 rows +
  «Show N more» (`collapse`). `/school/groups`: search (group or member),
  teacher filter, compact rows that open into the full card. The home lists
  8 of today's lessons + «All N lessons today →».

## Group and individual cards (stage 15б, 162, owner 2027-01-02)
- «Groups & individuals» (`/school/groups`): groups (rows open the card; a
  new group opens its card) and **individuals** = students with their own
  schedule slots or a rate / price row (`IndividualsList`; «+ Individual
  lessons» finds a student → their card). «Left» students are hidden.
- The card: `/school/groups/<id>` and `/school/groups/student/<id>`
  (`components/school/target-card-page.tsx`, parts in `target-card.tsx`;
  coordinators / admins, `canManageStudentGroups`). Top: the group's
  `GroupCard` (`bare`: name, teacher, company, call link, members) or the
  individual's main tutor + status, company, call link («Student’s page →»
  for the map, homework, notes). Then «Course and pause» (program select,
  `PauseControl`), «Schedule» (their slots with delete, «+ Add lessons» =
  `ScheduleManager part="add"` with `fixed` target; an individual's card
  shows only their own slots, not their groups'), «Next two weeks» with
  «Moved», «Rate and price». The lesson length is still the slot's start /
  end.
- **Rate and price (162):** `lesson_rates` (group XOR student,
  `effective_from` Kyiv date, `teacher_rate`, `client_price` numeric(10,2),
  `currency` UAH / EUR / USD, `set_by`; service role only). A change applies
  from its date, **today or later only** — past lessons keep their values,
  nothing is recalculated; a second change on the same date replaces that
  date's row (`setLessonRate`, `lib/actions/rates.ts`). A lesson's values =
  `rateOn(rows, date)` (latest `from` ≤ date). Pure rules
  `lib/school/rates-core.ts` (tested: `rateProblem`, `parseAmount`,
  `money`), loader `lib/school/rates.ts`. Only coordinators / admins see
  them for now; the teacher's own rate and the HR's price come with 15д /
  16, payouts and invoices with the reports.

## Date and time picker (stage 15в, owner 2027-01-02)
- No browser date / time fields in the school cabinet: `DatePicker`,
  `TimePicker`, `LessonTime` (`components/ui/date-time-picker.tsx`; pure
  `lib/ui/date-time-core.ts`, tested). A month calendar (Monday first, days
  before `min` off, today ringed), «Today / Tomorrow / Next Monday», `clearable`
  for optional dates; times as buttons every 15 minutes 07:00–22:00;
  `LessonTime` = start + length 45 / 60 / 90 min + end (the end follows the
  start). Kyiv dates and times. Used in «Add lessons» (date, time, starting
  date), the pause «until», the rate «from» and the trial request's time —
  now a Kyiv date + time (`kyivParts` / `kyivIso`), no longer the browser's
  time zone. New school forms use these.

## Companies (149 + 150, owner 2026-12-25)
- Corporate clients: «Companies» in the school sidebar → `/school/companies`
  (`components/school/companies-manager.tsx`; coordinators / admins,
  `canManageStudentGroups`, checked in `lib/actions/companies.ts`): add /
  edit (name, contact person, contact email, note) / delete (its groups and
  students stay, with no company), search, «N groups · M individual · K
  students» → the company's card. `companies` (unique name, case ignored;
  service role only).
- **A company has groups and / or individual students** (owner, 2026-12-25):
  a group gets a company (`student_groups.company_id`, 150 — picker in the
  open group card on `/school/groups`, filter «All companies / No company /
  <name>», chip on the row), a student learning one to one gets one
  (`profiles.company_id`, 149 — hidden like email, guard trigger
  `protect_profile_company`; set on `/school/students/<id>`, «— Private
  client —» = none). Members of a company's group count for it.
  `/school/companies/<id>` (`components/school/company-people.tsx`): stats,
  Groups (add a group with no company, take one out, link to it on Groups via
  `?q=`), Individual students (search to add, take out), «Everyone in its
  groups». Pure `companyPeople` / `companiesOf` / `matchesCompanies`
  (`lib/school/companies-core.ts`, tested), `loadCompanyLinks`
  (`lib/school/companies.ts`, soft before 149 / 150). **15г (2027-01-02):**
  group rows open the group card, individual students their individual
  card; «New group» opens the new group's card; «Add student» right on the
  card (`AddStudent` with `place`: «Learns» = one to one for the company →
  `setStudentCompany`, or in one of its groups → `setGroupMember`; an
  email that is already a student's gets «Add them to …»). Inviting the
  company's HR comes with stage 16. The Students list
  shows every company a student learns for (own + groups') as chips and
  filters by it; the schedule's company filter matches a group by its own
  company, else its members'. Next: reports per company.

## Company HR cabinet (stage 16, 164, owner 2027-01-02)
- Role **`hr`** (164 adds it to `profiles_role_check`; `homePathForRole` →
  `/hr`, `canUseHrCabinet`, label «Company HR»). Their company =
  `profiles.company_id` (149). Never picked in the role select
  (`assignableRoles` leaves it out; an HR row shows only «Company HR»);
  `set_user_role()` can't make one. The middleware sends signed-out `/hr`
  to `/login`.
- **Invited from the company card** («HR» block,
  `components/school/company-hr.tsx` → `inviteCompanyHr`,
  `lib/actions/company-hr.ts`, coordinators / admins): name + email → a
  new auth user + profile `hr` with the company and a Ukrainian letter
  (`hrLetter`, `lib/hr/invite-core.ts`, tested) whose button is the staff
  `/invite?token_hash=…` link → `/go` → `/hr`; an HR email → moved to this
  company (and unblocked); any other account's email → refused. If the
  letter didn't go, a text to paste. «Remove access» / «Restore access» =
  ban (`setHrBlocked`), data kept.
- **The cabinet** `/hr` (Ukrainian, own light header, EnGlobal wordmark):
  the company from the profile, never from the URL; periods 30 days / 3
  months / a year. `HrReport` (`components/hr/hr-report.tsx`; loader
  `loadCompanyReport`, `lib/hr/report.ts`, service role; pure
  `lib/hr/report-core.ts`, tested): tiles (employees, attendance,
  homework done, skills closed, level up) and per employee (everyone
  `companyPeople` counts: its groups' members + its individuals): what they
  learn, **attendance** = past timetable dates of their slots, not moved or
  paused (`pastOccurrences`) vs live sessions they have results in;
  **homework** given in the period vs finished, with the score; **level at
  the start → now** (the trial result's level, else the map after the first
  test → `suggestLevel` of the map now); **skills** known and closed in the
  period (`closedSkills`: became «knows» in the period and still are).
  Never test answers, staff notes or vocabulary. The school sees the same
  page as «View as HR →» (`/school/companies/<id>/report`).

## Coordinator report and student view (stage 5c)
- `/school/report`: per cluster (states, provisional share, contradictions,
  tutor disagreeing = `student_map_history` rows from lesson/tutor that
  changed the state, answers correct/skipped, needs review) and per item
  (correct/wrong/skipped, typed answers marked wrong, grouped). No CSV
  export (removed at the owner's request, 2026-12-14).
  Pure aggregation `lib/map/report-core.ts` (tested), reads `lib/map/report.ts`
  (pages through 1000-row limits). **needs review** is computed, not stored:
  distinct typed answers graded wrong — possible variants to accept.
- `/school/students/[id]`: a student's map + next steps + every test answer;
  linked from the Users table and from trial requests.
- vitest resolves `@/` via `vitest.config.mts`.
- **Студенти / Воронка / Акаунти (owner, 2027-01-02: a Students page with
  a Students / All accounts toggle made no sense).** **«Студенти»**
  (`/school/students`) = people who learn: `isLearning` (status set and not
  «not enrolled», or in a group, or with own timetable slots —
  `loadLearning`, `lib/school/learning.ts`); columns Студент · Як навчається
  (chips «Група «…»» → group card, «Індивідуально» → individual card) ·
  Компанія · Викладач (groups' + own slots' + main tutor) · Статус · Вхід;
  filters name, form (group / individual), company, teacher, status.
  **«Воронка»** (`/school/funnel`) = everyone else not «left»: each
  person's step (`funnelStage` / `FUNNEL_STAGE_LABELS` in `students-core.ts`,
  tested: registered → testing → map → trial requested → scheduled → done →
  result → wants to enroll / a call), stage chips as filters, the table
  (map bar, test, trial, registered, added by — `components/school/student-cells.tsx`),
  then the trial requests (`#trials`) and results (`#results`) — moved from
  `/school/trials`, which redirects — and the funnel numbers per period
  (moved from Today). **«Акаунти»** (`/school/accounts`,
  `components/school/all-accounts.tsx`: every account with roles /
  Englobal and the public tests); `/school/users` and
  `/school/students?tab=accounts` redirect there. The student page
  opens with **«Як навчається»** (`components/school/student-learns.tsx`;
  owner, 2027-01-02: clear at a glance): the next lesson, each group
  highlighted («Група» + name, teacher, course, days, company → the group
  card) and «Індивідуальне навчання» only when set up (own slots, a teacher
  or a company → the individual card), else a small «+ Індивідуальне
  навчання». **The teacher, company and call link belong to the group or
  the individual card, not to the student** (owner): the student page keeps
  «Статус» and shows the companies read-only (own + groups', «приватний
  клієнт» when none, each → the company card) at the top of «Як
  навчається»; the individual card has «Викладач індивідуальних уроків»
  (`StudentAssignment show="tutor"`, = `profiles.tutor_id`), the company
  (who pays), the call link and the tutor history.
- Pure student rows: `lib/school/students-core.ts` (tested); loader
  `lib/school/students.ts` (used by «Студенти» and «Воронка»). Tutors see only their own students
  (`/tutor/students`).

## Student funnel (stage 5d, 092)
- Events in `product_events` (077, `trackEvent`, wrapped in `after()`):
  `test_page_viewed` (`/test/<slug>`, client beacon → `lib/actions/funnel.ts`,
  visitor = random `eg_vid` cookie), `student_registered`, `test_started`,
  `test_finished`, `map_viewed`, `trial_requested`; each once-only via a
  partial unique index. IDs only, never typed text.
- «Воронка» `/school/funnel` «Скільки людей пройшло кожен крок» (7 / 30 days / all): distinct people per step +
  trial lessons scheduled (`lib/analytics/student-funnel.ts`).

## Tutor cabinet (stage 6, 093)
- **Design (2026-12-25, owner: intuitive, stylish, modern):** the sidebar
  (`components/tutor/tutor-shell.tsx`) is grouped — Teach (School for
  coordinators / admins, Dashboard, Students, Lesson history), Content (My
  Lessons, Programs, Activities), Explore (Public Lessons, Teaching Lab,
  Blog); Settings sits by the profile. The dashboard opens with
  `DashboardToday` (`components/tutor/dashboard-today.tsx`): a greeting by
  Kyiv time with the teacher's name, «Start a live lesson», «N students»
  (when they have school students or are school staff), «Last lesson» with
  its % right → its history page; then Programs / Recent Lessons, the board
  banner, favourites, Discover.
- A coordinator picks the tutor in a trial request (`trial_requests.tutor_id`).
  That tutor gets **Students** in the tutor sidebar (`/tutor/students`,
  `/tutor/students/[id]`); coordinators see it too, and the same lesson
  form is on `/school/students/[id]`. Access: `lib/tutor/access.ts`
  (`canTeachStudent`).
- Lesson form (`components/tutor/lesson-form.tsx`, staff English; stage 3a,
  2026-12-21, owner: «просто і зручно і вчителю і студенту»): the tutor marks
  **single skills** (grammar, vocabulary, reading, speaking, writing) as
  Knows / Passive / Border / Fading — only what they saw; the rest is left
  alone. **After a live lesson** (owner, 2026-12-21: «показувати ті теми
  про які був урок»): `/tutor/history/<session>` → «Students' maps», one
  row per own signed-in student (`studentLinks`) with «Update map» and
  «✓ Updated» / «Map not updated» (`components/tutor/session-map-updates.tsx`,
  loader `loadSessionMapContext` in `lib/tutor/lesson-context.ts`). The form
  lists only the lesson's skills (`lessonSkillCodes`: `lessons.map_codes` +
  the activities' `set_map_codes`, a topic code = all its skills) with the
  student's exercise results as hints (`exerciseHints`: ≥ 3 answers, ≥ 80 %
  → Knows if written / Passive, < 50 % → Border, picked in advance); any
  other skill via «+ Another skill» (search). «Nothing to change» saves the
  status only. Skipping is fine: coded exercises move the map anyway (stage
  8); only speaking / writing / the tutor's view wait. Status in
  `lesson_map_updates` (131; session_id without FK — live sessions are
  deleted, results stay; service role only). On the student pages the form
  is search only. No automatic suggestions for other topics. A touched topic **follows its skills**
  (`topicFromSkills` in `lib/map/lesson.ts`, pure, tested: unmarked skills
  count as the topic's state when it is knows / passive, else fog; all knows
  → knows, any fading → fading, any border / fog → border, else passive);
  `tutorChanges` lists the node and topic changes, shown live under «You
  marked». The mark is final (basis `item`, not provisional), source
  `tutor`; exercises can move it later (stage 8). Saved by
  `saveLessonResult` (`lib/actions/lesson.ts`, recomputed on the server):
  states + `student_map_history` rows (scope, `prev_state`, `changed_by`,
  note) → the report's «tutor disagrees».

## Live lesson results (stage 2a, 106)
- Saved **at once, not on Finish** (a host may just close the window): an
  AFTER INSERT/UPDATE trigger on `participant_progress` (written when a
  student finishes an activity) copies the row into `live_lesson_results`
  via `save_live_lesson_results(session, participant, activity_index)`; a
  BEFORE DELETE trigger on `sessions` refreshes all once more before CASCADE
  (self-paced tests skipped; a failed copy never blocks the save or the
  delete). A row has: participant name, `student_id` (when a signed-in student
  played), lesson / set / mechanic / title snapshot, `activity_index`,
  score, correct / incorrect / total and the raw state (`answers`). No app
  code writes it.
- `session_participants.user_id` = `auth.uid()` at insert, set by a trigger
  (never from the client), never changed.
- RLS: host and lesson owner read; a student reads their own rows. Base for
  2b (tutor history) and 2c (student cabinet).
- **Lesson history (2b):** «Lesson history» in the tutor menu →
  `/tutor/history` (the live lessons you hosted: date, title, each student's
  correct/total, guest vs student) and `/tutor/history/<session>`: first a
  short summary (class % right, the hardest activity, who needs attention =
  under 60%, max 3; `sessionSummary`), then the students × activities table
  folded under «Show details» (owner's choice, 2026-12-18). Read with the user's client (RLS) + `host_id = me`
  (`lib/live-results/history.ts`); pure grouping `history-core.ts` (tested).
  A signed-in student's name links to their page only if they're your
  student (school staff: any) — `studentLinks`.
- **Student cabinet (2c):** «Мої уроки» on `/student` (latest 5) and
  `/student/lessons` (all): date, lesson title, correct of total, each
  activity in `<details>`. Own rows via the student's client (RLS +
  `student_id = me`, `lib/live-results/student.ts`); lesson titles with the
  service role (tutors' lessons are private), only for those lesson ids;
  joined twice → latest result per activity (`studentLessons`, tested).
- Retention (owner's choice, 108): a signed-in student's rows are kept for
  good; guests' (`student_id` NULL) for 90 days — `purge_old_guest_results()`,
  daily pg_cron job `purge-old-guest-results`.

## Open lessons: back to them, no duplicates (owner, 2026-12-28)
- A teacher who leaves the host page sees **«Lesson in progress: <title> ·
  code · opened 14:05 — Return to lesson / End lesson»** on top of every
  tutor / school cabinet page (`components/tutor/open-lesson-bar.tsx`,
  re-read on each page change via `myOpenLessons`; hidden on the host page).
- Starting a lesson that is already open (Launch, Schedule's Start, a trial)
  goes back to it (invites topped up) instead of a second session; the
  host's other open lessons **nobody joined** are ended first
  (`reuseOrCloseOpen`, `lib/live/open-sessions.ts`). One with students is
  never ended by a click elsewhere — the bar offers End. Testing one
  activity (`createSession`) only reuses, never ends anything.
- Students see only the newest invitation per teacher (`loadLiveInvites`).

## Live lesson for chosen students (107)
- The host invites registered students from the live session's waiting
  room («Invite students», `components/tutor/session-invite-panel.tsx`;
  **every host** since 2026-12-18 (owner's choice; was admin only):
  `canInviteStudentsToSession`, checked again in `setSessionInvite` /
  `inviteGroupToSession`, `lib/actions/session-invites.ts`, which also check
  the session is theirs and the student / group is theirs). A tutor with no
  own students or groups doesn't see the panel at all; school staff always do.
  **Only the host's own students are listed and invitable** (owner's rule,
  2026-12-18; `isOwnStudent`): the groups they teach and their students =
  trial requests naming them + members of those groups — never every student, no search
  there, for admins too. The panel lists the groups first (a column, one row
  each with just «Invite group» — no member list, owner's choice), then,
  with no heading, only the students in none of those groups. Rows in
  `session_invites` (session + student, CASCADE with the session; service
  role writes; RLS: the student and the host read).
- **End of the lesson → back to the cabinet** (owner, 2026-12-25): a
  signed-in student (`joinAs`) on «Lesson complete!» (`lesson_complete`) or
  after the host ends the session (`game_ended`) gets «До мого кабінету» and
  goes to `/student` by themselves after 10 s («Залишитися тут» stops it;
  `components/play/back-to-cabinet.tsx`). Guests stay on the page.
- The student sees «Урок іде зараз → Приєднатися» on `/student`
  (`components/student/live-lessons.tsx`, re-reads every 15 s) → `/play/<code>`:
  a signed-in student's name is filled in; an invited one joins at once
  (`PlayerView` `joinAs`), so results link to the account (106).
- **Groups (109 → 110): school groups with a tutor.** Only coordinators and
  admins create them, add students and name the group's tutor on
  `/school/groups` (`components/school/student-groups-manager.tsx`,
  `lib/actions/student-groups.ts`, `canManageStudentGroups`; owner's rule,
  2026-12-18). Tutors never edit groups: they see the groups they teach
  (`student_groups.tutor_id`) read-only on `/tutor/students` and invite them
  from the waiting room. Group members count as that tutor's students
  (`canTeachStudent`, `isOwnStudent`, the tutor's Students link).
- **Call links (134, user stories У4 / В4 / В3):** Zoom / Meet / Teams link
  kept for a student (`profiles.call_link`, hidden like `email`, guard
  trigger; set on `/school/students/<id>` and `/tutor/students/<id>` by
  coordinators / admins and the student's tutors — `canTeachStudent`) and
  for a group (`student_groups.call_link`; `/school/groups` and the group
  card on `/tutor/students`, coordinators / admins and the group's tutor);
  `components/tutor/call-link-field.tsx` → `lib/actions/call-links.ts`.
  The host can set a **one-off link for one lesson** in the waiting room
  («Change for this lesson»; `session_call_links`, CASCADE with the session,
  service role only). The student's «Урок іде зараз» card gets «Увійти на
  урок» + «Відкрити дзвінок (Zoom)»: `resolveCallLink` (pure
  `lib/call-links.ts`, tested: one-off → the student's own → the host's
  group the student is in), `studentCallLinkForSession`. Links are https
  only (`cleanCallLink`). The invite panel glows («Invite first») until
  someone is invited, then shows «N invited · M joined» and «Joined / Not
  joined yet» per student (`sessionJoinedStudents`, by
  `session_participants.user_id`, re-read every 8 s).
  **The host's side** (owner, 2026-12-25: «в кабінеті вчителя його нема»):
  the live lesson's top bar has «Join call ↗» (never a platform name: it may be Meet or Teams; `HostCallButton`,
  `sessionCallLinksForHost`: the one-off link, else the distinct links the
  invited students see, «Calls (N)» with names when they differ; re-read
  every 20 s; pure `hostCallLinks`), and `/tutor/students` shows each
  student's own link next to their row (`loadStudentCallLinks`). The host
  top bar is `z-40`. **No «Disconnected» anywhere** (owner, 2026-12-25: presence drops while students are still there): panels show «Live» or nothing, no overlay, no toast.

## Pilot stages
0 recon ✅ · 1 roles + self-registration ✅ · 2 self-paced test + responses ✅
· 2.5 test player v2 (no feedback, skips, Student test switch) ✅ · 2.6 more
exercise types (088: `sentence_builder`, `find_the_mistake`; since 090 also live
for all tutors: `<Mechanic>PlayerPanel` + a host panel per mechanic. Sentence Builder / Find the Mistake: `SentenceBuilderHostPanel` / `FindTheMistakeHostPanel` on the generic `QuizIndividualHostPanel` (`lib/mechanics/quiz-host-panel.tsx`; `quizAnswer` in `question_answer` → the task the student is on, the correct answer, their answer green / red, a breakdown when done). Sequence individual: the order live via `sequence_individual_order` (350 ms) + `sequenceOrder` in `question_answer` → positions green / red. Word Bank (host panels redone 2026-12-19, pure helpers `lib/mechanics/word-bank/host-view.ts`, tested): individual — a class bar (submitted / working, class %, each gap «n. answer · right/of», «Go over:» gaps under 60 %), «Text & answers» (the key + extra words, host only), and per student the text as they see it with numbered gaps (`word_bank_individual_fill` at every change → placed words live; after Submit green / red with → answer); shared — filled n/N + «right so far» (host only), the text and bank as students see it, «Answers». Events from another activityIndex are ignored; all reset on a new activity. Not restored after a host reload. The old shared `FillTheGapHostPanel` is unused. Fill the Gap itself has `FillTheGapIndividualHostPanel`: the student's fills live via `ftg_individual_answer`, 350 ms debounce, options at once, + `ftgFills` / `ftgResults` in `question_answer` → «Student sees», correct answers, a flash after Check, a breakdown when done; not restored after a host reload),
plumbing in `lib/mechanics/individual-quiz.tsx`; T/F and Speed Match in tests; evidence kind В/П per
mechanic in `grading.ts` `EVIDENCE_KIND`; item bank in `docs/karta/bank.md`; Find the Mistake: every word that differs from the corrected sentence counts (two-word mistakes: either one, the instruction says so); an item with no such word — a missing word — is refused by the import (`extraItemCheck`) and the editor (`findTheMistakeProblem`)) ✅
· 3 map
tables (clusters, nodes, edges, student states + history; seeds from
`docs/karta/`) · 4 state rules + **adaptive next-item selection**
(`docs/karta/adaptive.md`) + recompute_map on Finish + unit tests ✅ · 5 map screen,
trial booking, coordinator view + per-cluster report (share of provisional,
contradictions, tutor disagreeing after a lesson, needs_review answers — decides where to grow the bank), funnel events ✅ · 6 tutor cabinet ✅.
Not now: auto set B, multiple schools, "supernova".
After the pilot: CEFR level overlay on the map — `docs/karta/plan-cefr-overlay.md`;
the map stays A2–B2 for now, extending it to C1 → C2 — `docs/karta/plan-levels-c1-c2.md`;
exercises update the map + skill → lessons + node codes in all content
(A1–C2, Business English) — `docs/karta/plan-learning-loop.md`. **Rule now:**
every lesson gets map codes `G11` / `G11.3` in its Map codes field
(`lessons.map_codes`, 094 — not tags); exercise-level codes only once the parser supports `{@G11.3}`.
