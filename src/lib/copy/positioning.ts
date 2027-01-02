// Shared positioning copy for public / SEO-facing pages. Centralized so the
// same core message stays consistent across the header, lesson pages and the
// public lessons listing without drifting into slightly different wording.
export const POSITIONING = {
  tagline: 'Live lesson experiences for tutors',
  heroTitle: 'Turn your lessons into experiences.',
  heroSubtitle: 'Lessons students want to explore, participate in and remember.',
  productExplanation:
    'EnGlobal helps tutors create and run live learning experiences where students actively participate, interact and collaborate — while tutors see what students are doing and guide the lesson in real time.',
} as const

/** The school's name on student-facing pages (owner, 2026-12-19): the
 *  landing `/`, its link preview, `/start`, `/student`, `/test`. EnGlobal is
 *  the platform: teachers' pages, tutor cabinet, live lessons (`/play`). */
export const SCHOOL_NAME = 'EnGlobal'

/** The one sign-up label on every public page (header and page CTAs). */
export const SIGNUP_CTA = 'Sign up free'
