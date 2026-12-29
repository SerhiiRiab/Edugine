// Static catalogue for the public /teaching-lab page. Kept separate from
// the `mechanics` DB table (used by the tutor-facing activity picker)
// since this page is public and shouldn't depend on an authenticated
// Supabase round-trip just to render marketing copy.

export type MechanicCategory =
  | 'vocabulary' | 'grammar' | 'speaking' | 'reading' | 'reading-listening' | 'writing' | 'simulation' | 'teaching-tool'

export interface TeachingLabMechanic {
  slug: string
  name: string
  description: string
  category: MechanicCategory
  emoji: string
  howItWorks: string[]
  bestFor: string[]
  example?: string
  bulkFormat?: string[]
}

export const CATEGORY_LABELS: Record<MechanicCategory, string> = {
  vocabulary: 'Vocabulary',
  grammar: 'Grammar',
  speaking: 'Speaking',
  reading: 'Reading',
  'reading-listening': 'Reading & Listening',
  writing: 'Writing',
  simulation: 'Simulation',
  'teaching-tool': 'Teaching Tool',
}

export const CATEGORY_COLORS: Record<MechanicCategory, string> = {
  vocabulary: 'bg-blue-50 text-blue-600 border-blue-200',
  grammar: 'bg-purple-50 text-purple-600 border-purple-200',
  speaking: 'bg-orange-50 text-orange-600 border-orange-200',
  reading: 'bg-teal-50 text-teal-600 border-teal-200',
  'reading-listening': 'bg-cyan-50 text-cyan-600 border-cyan-200',
  writing: 'bg-green-50 text-green-600 border-green-200',
  simulation: 'bg-rose-50 text-rose-600 border-rose-200',
  'teaching-tool': 'bg-slate-50 text-slate-500 border-slate-200',
}

// Short, category-level SEO taglines shown directly under each mechanic's H1
// and folded into its meta description. Rotated per category (rather than
// repeating one boilerplate phrase on every page) so the target keyword
// set — ESL/EFL activity, Business English lesson, interactive classroom
// activity, language tutor tool, online teaching activity, vocabulary game,
// speaking activity, roleplay for ESL — appears naturally across the set
// without stuffing any single page.
export const CATEGORY_SEO_TAGLINES: Record<MechanicCategory, string> = {
  vocabulary: 'Vocabulary game for ESL & Business English tutors',
  grammar: 'Grammar activity for ESL & Business English learners',
  speaking: 'Speaking activity for ESL & Business English tutors',
  reading: 'Reading activity for ESL and EFL classrooms',
  'reading-listening': 'Interactive classroom activity for ESL and EFL tutors',
  writing: 'Writing activity for ESL & Business English learners',
  simulation: 'Roleplay for ESL & Business English learners',
  'teaching-tool': 'Online teaching tool for language tutors',
}

function lowerFirst(s: string): string {
  return s.charAt(0).toLowerCase() + s.slice(1)
}

// Builds a unique, keyword-rich meta description per mechanic: the existing
// human-written `description` (already unique per page) followed by a short
// clause naming the mechanic and its category tagline.
export function getMechanicMetaDescription(mechanic: TeachingLabMechanic): string {
  const tagline = lowerFirst(CATEGORY_SEO_TAGLINES[mechanic.category])
  return `${mechanic.description} ${mechanic.name} is a free ${tagline}, ready to run in your next online lesson.`
}

// A few categories only have one or two mechanics, so same-category alone
// can't fill a 3-item "related mechanics" list — top up from a closely
// related category in that case.
const RELATED_FALLBACK_CATEGORIES: Partial<Record<MechanicCategory, MechanicCategory[]>> = {
  'reading-listening': ['reading', 'speaking'],
  writing: ['reading', 'grammar'],
  'teaching-tool': ['reading-listening', 'simulation'],
}

export function getRelatedMechanics(mechanic: TeachingLabMechanic, limit = 3): TeachingLabMechanic[] {
  const related = TEACHING_LAB_MECHANICS.filter(
    (m) => m.category === mechanic.category && m.slug !== mechanic.slug
  )

  for (const category of RELATED_FALLBACK_CATEGORIES[mechanic.category] ?? []) {
    if (related.length >= limit) break
    const extras = TEACHING_LAB_MECHANICS.filter(
      (m) => m.category === category && m.slug !== mechanic.slug && !related.includes(m)
    )
    related.push(...extras)
  }

  return related.slice(0, limit)
}

export const TEACHING_LAB_MECHANICS: TeachingLabMechanic[] = [
  {
    slug: 'swipe-battle',
    name: 'Swipe Battle',
    description: 'A fast-paced card game where students swipe right if a definition is correct, left if wrong — or judge any statement by your own criteria.',
    category: 'vocabulary',
    emoji: '👈👉',
    howItWorks: [
      'Create cards with a term and definition, or a single statement',
      'Students swipe right (correct/agree) or left (incorrect/disagree)',
      'Results appear instantly — tutor sees who got what right',
      'Cards with mistakes become discussion points',
    ],
    bestFor: ['Vocabulary review', 'Myth-busting', 'Judging advice', 'Grammar rules check'],
    example: '"Sales Myths" — students swipe to judge whether each belief about sales is true or a common misconception',
    bulkFormat: [
      'Term or statement | Definition or explanation',
      'Single statement (no definition = judgment swipe): just the statement on one line',
    ],
  },
  {
    slug: 'true-false',
    name: 'True or False',
    description: 'The whole group votes simultaneously — True or False. Tutor reveals the answer and sees who got it right.',
    category: 'vocabulary',
    emoji: '✅',
    howItWorks: [
      'A statement appears on screen',
      'All students vote at the same time',
      'Tutor reveals the answer',
      'Results show per student',
    ],
    bestFor: ['Comprehension checks after reading or video', 'Grammar myth-busting', 'Warm-up activities'],
    example: '"Crisis Communication Myths" — students vote whether each statement about handling a PR crisis is true or false',
    bulkFormat: ['Statement | True', 'Statement | False'],
  },
  {
    slug: 'multiple-choice',
    name: 'Multiple Choice',
    description: 'Classic quiz format with one correct answer and up to 5 distractors. Individual or vote mode.',
    category: 'vocabulary',
    emoji: '🎯',
    howItWorks: [
      'Question appears with 2-6 options',
      'Students pick one answer',
      'Tutor reveals correct answer with explanation',
      'Results shown per student',
    ],
    bestFor: ['Grammar practice', 'Vocabulary in context', 'Comprehension questions'],
    example: '"What does \'due diligence\' mean?" — four options, one correct, instant feedback',
    bulkFormat: ['Question | Correct Answer | Wrong Option 1 | Wrong Option 2 | Wrong Option 3'],
  },
  {
    slug: 'word-choice',
    name: 'Word Choice',
    description: 'Fill-in-the-blank with multiple choice options. Students choose the correct word to complete a sentence.',
    category: 'grammar',
    emoji: '📝',
    howItWorks: [
      'Sentence with a blank appears',
      'Students choose from 2-4 options',
      'Correct answer revealed with full sentence',
      'Tutor discusses why other options are wrong',
    ],
    bestFor: ['Grammar in context', 'Collocations', 'Prepositions', 'Vocabulary in use'],
    example: '"We need to ___ the scope before we go any further." (clarify / reduce / expand / finalise)',
    bulkFormat: ['Sentence with ___ | Correct Answer | Wrong Option 1 | Wrong Option 2 | Wrong Option 3'],
  },
  {
    slug: 'fill-the-gap',
    name: 'Fill the Gap',
    description: 'Students type the missing word or phrase into a blank. No multiple choice — free input tests real recall.',
    category: 'grammar',
    emoji: '✏️',
    howItWorks: [
      'Sentence with blank appears',
      'Student types their answer',
      'System checks against correct answer',
      'Correct answer shown after submission',
    ],
    bestFor: ['Active recall vocabulary', 'Grammar forms', 'Spelling practice'],
    example: '"The project is _______ schedule — we need to catch up." (behind)',
    bulkFormat: ['Sentence with ___ | Correct Answer'],
  },
  {
    slug: 'word-bank',
    name: 'Word Bank',
    description: 'Students select words from a bank to complete sentences. Good for grammar structures and collocations.',
    category: 'grammar',
    emoji: '🔤',
    howItWorks: [
      'Sentences with blanks provided alongside a word bank',
      'Students assign words to blanks',
      'Tutor reviews results and discusses choices',
    ],
    bestFor: ['Grammar structures', 'Word order', 'Collocations', 'Sentence building'],
    example: 'Completing a business email using words from a bank: submit, deadline, confirm, attached',
  },
  {
    slug: 'correct-the-mistake',
    name: 'Correct the Mistake',
    description: 'Each sentence contains one deliberate mistake. Students find it and correct it — directly in the text.',
    category: 'grammar',
    emoji: '✅',
    howItWorks: [
      'Sentence appears on screen',
      'Student clicks to edit and types the correction',
      'Check button shows if correct with the right answer',
      'Tutor discusses the grammar point',
    ],
    bestFor: ['Common grammar mistakes', 'Editing skills', 'Error awareness'],
    example: '"We are looking forward to work with you." → "We are looking forward to working with you."',
    bulkFormat: ['Incorrect sentence | Correct sentence'],
  },
  {
    slug: 'find-the-mistake',
    name: 'Find the Mistake',
    description: 'Each sentence hides one wrong word. Students tap the word they think is wrong — a quick way to check whether they notice the error.',
    category: 'grammar',
    emoji: '🔍',
    howItWorks: [
      'A sentence with one deliberate mistake appears',
      'Each student taps the word they think is wrong',
      'The right word is shown with the corrected sentence',
      'Tutor sees who spotted the mistake and discusses the rule',
    ],
    bestFor: ['Error awareness', 'Grammar review', 'Quick checks before writing', 'Recognition before production'],
    example: '"She don\'t like coffee." → tap "don\'t" (doesn\'t)',
    bulkFormat: ['Sentence with the mistake | Corrected sentence'],
  },
  {
    slug: 'sentence-builder',
    name: 'Sentence Builder',
    description: 'Students build a sentence from word tiles in the right order. Some tiles are extra, so they have to think about the grammar, not just the order.',
    category: 'grammar',
    emoji: '🧱',
    howItWorks: [
      'Students see a prompt (optional) and a set of shuffled word tiles',
      'They tap the tiles in order to build the sentence',
      'Extra tiles are distractors — not every tile belongs in the answer',
      'The correct sentence is shown after they check',
    ],
    bestFor: ['Word order', 'Questions and negatives', 'Reported speech', 'Tense forms'],
    example: 'Prompt: He asked me: "Where do you live?" → He asked me where I lived. (extra tiles: did, live)',
    bulkFormat: ['Correct sentence | extra words, comma-separated | Prompt (optional)'],
  },
  {
    slug: 'odd-one-out',
    name: 'Odd One Out',
    description: 'Four words, one doesn\'t belong. Students tap it — then the real work starts: why? A quick vocabulary task that turns into speaking.',
    category: 'vocabulary',
    emoji: '🔎',
    howItWorks: [
      'Each student sees 3–6 words and taps the one that doesn\'t belong',
      'The odd one and a short "why" are shown after they answer',
      'The teacher asks students to explain — a different answer can be fine if they defend it',
    ],
    bestFor: ['Topic vocabulary', 'Collocations (make / do / take)', 'Word classes and meaning groups', 'Warm-ups that lead to speaking'],
    example: 'make · *do · take · have (homework) → we say do homework, not make',
    bulkFormat: ['word | word | *odd word | word | why: explanation (optional)'],
  },
  {
    slug: 'word-formation',
    name: 'Word Formation',
    description: 'A sentence with a gap and a word in capitals: students write the right form — noun, adjective, adverb, negative. The classic B1–B2 exam task, checked instantly.',
    category: 'vocabulary',
    emoji: '🧩',
    howItWorks: [
      'Each student sees a sentence with a gap and a base word, e.g. SUCCESS',
      'They type the form that fits (successful)',
      'Spelling counts; capitals don\'t; other accepted forms can be added after /',
      'The right form is shown after they check',
    ],
    bestFor: ['Suffixes and prefixes', 'Word families', 'Exam preparation (B1 Preliminary, B2 First)', 'Spelling of derived words'],
    example: 'She was very ___ in her new job. (SUCCESS) → successful',
    bulkFormat: ['sentence with ___ | BASE WORD | right form (others after /)'],
  },
  {
    slug: 'rephrase',
    name: 'Rephrase',
    description: 'Key word transformation: students complete a second sentence so it means the same as the first, using a given word. Grammar in action, not in isolation.',
    category: 'grammar',
    emoji: '🔄',
    howItWorks: [
      'Each student sees a sentence, a key word in capitals and a second sentence with a gap',
      'They fill the gap with 2–5 words, using the key word without changing it',
      'Contractions count either way; other right answers can be added after /',
      'The answer is shown after they check; the teacher discusses other possible versions',
    ],
    bestFor: ['Tenses and passives', 'Modals and reported speech', 'Exam preparation (B1+, B2 First)', 'Paraphrasing'],
    example: 'I haven\'t seen him for years. (LAST) → The ___ him was years ago. → last time I saw',
    bulkFormat: ['first sentence | KEY WORD | second sentence with ___ | words for the gap (others after /)'],
  },
  {
    slug: 'dialogue-path',
    name: 'Dialogue Path',
    description: 'A whole conversation the student steers: at each step the other person speaks and the student picks a reply. Good replies calm a customer or win a deal; poor ones make things worse — and the conversation can take another road.',
    category: 'speaking',
    emoji: '🧭',
    howItWorks: [
      'The other person speaks; the student picks one of 2–4 replies (best, OK or poor)',
      'They see the reaction, a tip on why the best reply works, and a mood bar that goes up or down',
      'Some replies jump to another branch; at the end the mood (or the branch) decides the ending',
      'The teacher sees how many chose each reply at every step, and each student\'s route and ending',
    ],
    bestFor: ['Complaints and customer service', 'Negotiations and small talk', 'Polite vs too direct (register)', 'Rehearsing a roleplay before speaking'],
    example: 'Receptionist: How can I help? → ★ Hi, I have a booking under Kim. · ◐ Room. Kim. · ✕ Give me my key. (→ the manager is called)',
    bulkFormat: ['[scene: what happens |] Speaker: what they say | *best reply => reaction | ~ok reply => reaction | poor reply => reaction -> key | tip: why', '[#key] end good / ok / poor | Title | what happens'],
  },
  {
    slug: 'complete-the-chat',
    name: 'Complete the Chat',
    description: 'A short messenger chat stops mid-conversation: students give the next reply. They pick the most natural one from options — or write it themselves.',
    category: 'speaking',
    emoji: '💬',
    howItWorks: [
      'Each student sees a short chat, like in a messenger',
      'They pick the best next reply from 2–6 options (the others are wrong, rude or unnatural) — or write it',
      'Their reply appears in the chat, green or red; the best reply is shown',
      'The teacher sees every student\'s replies and discusses the tricky ones',
    ],
    bestFor: ['Functional language (offers, requests, apologies)', 'Natural responses', 'Register: polite vs too direct', 'Homework practice'],
    example: 'Sam: Fancy a film tonight? → ✓ Sounds great! What time? · ✗ Yes, I fancy. · ✗ No, I am not free tonight free.',
    bulkFormat: ['Name: message / You: message / Name: message | *right reply | wrong reply | wrong reply', 'Name: message | write: the reply (other accepted replies after /)'],
  },
  {
    slug: 'label-it',
    name: 'Label It',
    description: 'One picture, numbered points: students name each point — pick the word from a bank or type it. A kitchen, a station, a body, an office: one picture gives a whole set of words.',
    category: 'vocabulary',
    emoji: '🏷️',
    howItWorks: [
      'Students see the picture with numbered points; one point pulses at a time',
      'They pick its word from the bank (the picture\'s words plus extra ones), or type it in the harder version',
      'Capitals don\'t count; the right word is shown after they check',
      'The teacher sees the picture with every answer and each student\'s words',
    ],
    bestFor: ['Topic vocabulary (home, travel, body, office)', 'Concrete nouns', 'Spelling (typed version)', 'Homework practice'],
    example: 'A kitchen with 8 points → 1 kettle, 2 sink, 3 fridge… (bank: kettle · sink · fridge · oven · spoon…)',
    bulkFormat: ['word (alternatives after /) | x, y — the point in % from the top-left corner | new (starts a new picture, optional) | type (optional) | extra: word, word (optional)'],
  },
  {
    slug: 'translate-it',
    name: 'Translate It',
    description: 'Students see a sentence in their own language and build it in English from word tiles — or type it. Extra tiles make them think about the grammar, not just the words.',
    category: 'grammar',
    emoji: '🔁',
    howItWorks: [
      'Each student sees a sentence in their own language',
      'They tap the English word tiles in order (some tiles are extra), or type the sentence',
      'Punctuation and capitals don\'t count; contractions are fine either way',
      'The correct English is shown after they check',
    ],
    bestFor: ['Tense and structure contrast with the mother tongue', 'Word order', 'Typical translation mistakes', 'Homework practice'],
    example: '«Я чекаю вже годину.» → I\'ve been waiting for an hour. (extra tiles: am, since)',
    bulkFormat: ["Sentence in the students' language | English sentence (alternatives after /) | extra: word, word (optional) | type (optional)"],
  },
  {
    slug: 'listen-type',
    name: 'Listen & Type',
    description: 'Students hear a short phrase and type exactly what they heard — or build it from word tiles. Real listening practice on every student\'s own device.',
    category: 'reading-listening',
    emoji: '🎧',
    howItWorks: [
      'Each student plays the recording on their own device — again or slower as often as they need',
      'They type the phrase (or tap the word tiles in order; some tiles can be extra)',
      'Punctuation and capitals don\'t count; one small slip of a letter in a long phrase is forgiven',
      'The correct phrase is shown after they check; no recording? the teacher reads it aloud',
    ],
    bestFor: ['Listening for detail', 'Weak forms and contractions', 'Spelling of heard words', 'Homework listening'],
    example: 'Hear: "I\'ve been waiting for ages." → type it, or build it from: been · waiting · I\'ve · for · ages · have',
    bulkFormat: ['Phrase as heard | tiles: extra, words (optional) | note for the recording (optional)'],
  },
  {
    slug: 'listening-quiz',
    name: 'Listening Quiz',
    description: 'Students listen to a short dialogue, announcement or voicemail and answer questions about it — real listening comprehension on every student\'s own device.',
    category: 'reading-listening',
    emoji: '🎧',
    howItWorks: [
      'Each student plays the recording on their own device — again or slower as often as they need',
      'Questions about it come one by one, each with 2–6 options',
      'Right / wrong is shown after each answer; one activity can hold several recordings',
      'No recording yet? the teacher reads the script aloud',
    ],
    bestFor: ['Listening for gist and detail', 'Real-life dialogues and announcements', 'Homework listening', 'B1–C1 comprehension'],
    example: 'Hear a returns-desk dialogue → "What will the shop give instead?" a refund · store credit · a discount',
    bulkFormat: ['script: Name: line / Name: line | Question? | *right | wrong | wrong', 'Next question about the same recording? | *right | wrong'],
  },
  {
    slug: 'listen-choose',
    name: 'Listen & Choose',
    description: 'Students hear a short phrase and pick what they heard among look-alikes — or what it means, or the right reply. Quick ear training for every level.',
    category: 'reading-listening',
    emoji: '👂',
    howItWorks: [
      'Each student plays the phrase on their own device — again or slower as often as they need',
      'They pick one of 2–6 options: the phrase among look-alikes, its meaning or a reply',
      'Right / wrong after each answer',
      'No recording? the teacher reads the phrase aloud',
    ],
    bestFor: ['Contractions and weak forms', 'Minimal pairs', 'Numbers, dates, prices', 'A1–B1 listening warm-ups'],
    example: 'Hear: "I\'d like a coffee." → I\'d like a coffee · I like a coffee · I liked a coffee',
    bulkFormat: ['Phrase heard | look-alike | look-alike', 'Phrase heard | *right reply | wrong reply'],
  },
  {
    slug: 'listen-match',
    name: 'Listen & Match',
    description: 'Students play several short recordings and match each one with its word, number, time or phrase — quick ear training for numbers, sounds and set phrases.',
    category: 'reading-listening',
    emoji: '🔗',
    howItWorks: [
      'Each student plays the recordings on their own device — again or slower as often as they need',
      'They match every recording with its word or phrase',
      'Live: recordings come one by one and the choice shrinks; homework: one matching screen',
      'No recording? the teacher reads it aloud',
    ],
    bestFor: ['Numbers, times, prices', 'Minimal pairs (ship / sheep)', 'Set phrases and their meaning', 'A1–B1 warm-ups'],
    example: 'Recordings: "quarter past three", "half past two", "ten to six" → 3:15 · 2:30 · 5:50',
    bulkFormat: ['what the recording says', 'what it says | what students match it with'],
  },
  {
    slug: 'speed-match',
    name: 'Speed Match',
    description: 'Race against time to match terms with definitions. The faster and more accurate, the better.',
    category: 'vocabulary',
    emoji: '⚡',
    howItWorks: [
      'Two columns — terms and definitions in random order',
      'Students match pairs as fast as possible',
      'Score based on accuracy and speed',
    ],
    bestFor: ['Vocabulary review', 'Term-definition pairs', 'Concept matching'],
    example: 'Match 10 project management terms (milestone, scope creep, KPI) with their definitions',
    bulkFormat: ['Term | Definition'],
  },
  {
    slug: 'use-the-word',
    name: 'Use the Word',
    description: 'Each card shows a new word or phrase with a speaking task — students use the word aloud straight away, about their own life.',
    category: 'speaking',
    emoji: '🗣️',
    howItWorks: [
      'A card appears on each student\'s device: the word on top, the task under it',
      'The student answers aloud — to the teacher or a partner',
      '«Done» moves to the next card; nothing is scored',
      'The teacher sees which card everyone is on',
    ],
    bestFor: ['Practising new vocabulary', 'Personalised speaking', 'Pair work', 'After the lesson words'],
    example: '"these days" → Tell your partner about something you\'re doing these days that you don\'t usually do.',
    bulkFormat: ['word or phrase | task'],
  },
  {
    slug: 'talk-time',
    name: 'Talk Time',
    description: 'Open discussion questions appear one by one. Tutor controls the pace. Pure conversation, no scoring pressure.',
    category: 'speaking',
    emoji: '💬',
    howItWorks: [
      'Discussion question appears on screen',
      'Tutor and student discuss freely',
      'Tutor advances to next question when ready',
    ],
    bestFor: ['Warm-up', 'Personal experience sharing', 'Opinion questions', 'Lesson wrap-up'],
    example: '"Describe a difficult negotiation you\'ve been part of. What made it challenging?"',
    bulkFormat: ['One question per line'],
  },
  {
    slug: 'elevator-pitch',
    name: 'Elevator Pitch',
    description: 'Students pitch an idea, product, or topic within a time limit. Timer visible on screen.',
    category: 'speaking',
    emoji: '🎤',
    howItWorks: [
      'Topic and context appear on screen',
      'Timer starts (30, 60, or 90 seconds)',
      'Student delivers their pitch',
      'Useful phrases shown as support during the pitch',
    ],
    bestFor: ['Presentation skills', 'Persuasion', 'Fluency under pressure', 'Creative thinking'],
    example: '"Pitch your company\'s service to a skeptical CFO. You have 60 seconds."',
    bulkFormat: ['Topic | Context (audience and situation)'],
  },
  {
    slug: 'speaking-challenge',
    name: 'Speaking Challenge',
    description: 'A word or phrase appears — students use it naturally in speech before the timer moves to the next one.',
    category: 'speaking',
    emoji: '🗣️',
    howItWorks: [
      'Words or phrases appear one by one with a timer',
      'Student uses the word naturally in a sentence',
      'Tutor clicks "Got it!" when done or timer advances automatically',
    ],
    bestFor: ['Vocabulary activation', 'Fluency practice', 'Spontaneous speech'],
    example: 'Meeting vocabulary — timebox, parking lot, consensus, action point — used in realistic sentences',
    bulkFormat: [
      'One word or phrase per line (bulk add)',
      'Instructions: written separately in the Instructions field',
    ],
  },
  {
    slug: 'debate-roulette',
    name: 'Debate Roulette',
    description: 'A controversial statement appears. Students argue for or against it — powerful for critical thinking and opinion expression.',
    category: 'speaking',
    emoji: '🔥',
    howItWorks: [
      'Statement appears on screen',
      'Students take a position and argue',
      'Tutor facilitates discussion',
      'Advances to next statement when ready',
    ],
    bestFor: ['Critical thinking', 'Argumentation', 'Expressing opinions', 'Business English discussions'],
    example: '"Remote work makes employees less productive." — argue for or against',
    bulkFormat: ['One statement per line (not a question — a statement to agree or disagree with)'],
  },
  {
    slug: 'case-study',
    name: 'Case Study',
    description: 'A real work situation the class solves step by step: understand the problem, weigh the options, decide and present — with useful phrases for every stage.',
    category: 'speaking',
    emoji: '💼',
    howItWorks: [
      'Everyone reads the case: the situation, key facts and their role',
      'The teacher opens the stages one at a time; each has a task and useful phrases',
      'Students note their ideas for each stage, then discuss them aloud',
      'The teacher sees every note and can show one to the class',
    ],
    bestFor: ['Business English', 'Problem solving', 'Meetings and decisions', 'B2–C1 discussion'],
    example: 'The Late Launch: the app is three weeks behind — launch with bugs, delay, or launch part of it?',
    bulkFormat: [
      'First line: case: Title | the situation | fact: … | role: You are …',
      'Then one line per stage (2–6): Title | the task | phrases: a; b; c | tip: for the teacher',
    ],
  },
  {
    slug: 'speed-debate',
    name: 'Speed Debate',
    description: 'Faster version of Debate Roulette. Quick-fire statements, short responses, high energy.',
    category: 'speaking',
    emoji: '⚡',
    howItWorks: [
      'Statements rotate quickly',
      'Students respond briefly (30-60 seconds each)',
      'High energy, fast pace',
    ],
    bestFor: ['Warm-up', 'Fluency', 'Quick opinion practice', 'Lesson openers'],
    example: '"Is it ever acceptable to lie to a client?" — 30 seconds to respond',
    bulkFormat: [
      'One statement per line',
      'Set-level useful phrases: one phrase per line in the Useful Phrases field',
    ],
  },
  {
    slug: 'taboo',
    name: 'Taboo',
    description: 'Describe a word without using the forbidden words. Classic party game format that builds circumlocution skills.',
    category: 'speaking',
    emoji: '🚫',
    howItWorks: [
      'A word appears with 4-5 forbidden words',
      'Student describes the word without using the forbidden ones',
      'Others guess the word',
      'Tutor tracks score',
    ],
    bestFor: ['Vocabulary activation', 'Circumlocution', 'Creative description', 'Team activities'],
    example: 'Describe "negotiation" without using: deal, discuss, agreement, talk, compromise',
    bulkFormat: ['Word | forbidden word 1, forbidden word 2, forbidden word 3, forbidden word 4'],
  },
  {
    slug: 'content-block',
    name: 'Content Block',
    description: 'Present a video, text, or audio to students. Add discussion questions and True/False comprehension checks — all in one activity.',
    category: 'reading-listening',
    emoji: '📖',
    howItWorks: [
      'Video or text shown to all students',
      'Tutor steps through discussion questions one by one',
      'Optional True/False comprehension cards follow',
    ],
    bestFor: ['Introducing a topic', 'Video comprehension', 'Reading activities', 'Flipped classroom'],
    example: 'TED talk on negotiation → 3 discussion questions → 4 True/False comprehension checks',
  },
  {
    slug: 'predict-and-verify',
    name: 'Predict & Verify',
    description: 'Students predict what a text is about from its headline, then read and verify their predictions.',
    category: 'reading',
    emoji: '🔮',
    howItWorks: [
      'Headline shown first',
      'Students predict what the text will say',
      'Full text revealed',
      'Students compare predictions with reality and discuss',
    ],
    bestFor: ['Reading skills', 'Activating prior knowledge', 'Critical thinking', 'Business case studies'],
    example: '"The Deal That Almost Didn\'t Happen" — students predict the story before reading',
  },
  {
    slug: 'jigsaw-reading',
    name: 'Jigsaw Reading',
    description: 'Each student reads a different text fragment, then shares their piece to reconstruct the full picture together.',
    category: 'reading',
    emoji: '🧩',
    howItWorks: [
      'Text split into 4 fragments',
      'Each student reads their fragment',
      'Group discusses to piece together the complete picture',
      'Discussion questions follow',
    ],
    bestFor: ['Reading comprehension', 'Information sharing', 'Collaborative learning', 'Longer texts'],
    example: '"What Makes a Brand Unforgettable" — 4 fragments on Identity, Consistency, Purpose, and Customer Experience',
    bulkFormat: ['Fragment Title | Fragment text (one fragment per line)'],
  },
  {
    slug: 'story-builder',
    name: 'Story Builder',
    description: 'Students write a short story using a shared word bank. Creative, collaborative, and vocabulary-focused.',
    category: 'writing',
    emoji: '📚',
    howItWorks: [
      'A story prompt and word bank provided',
      'Student writes incorporating as many target words as possible',
      'Stories shared and discussed',
    ],
    bestFor: ['Vocabulary in context', 'Creative writing', 'Narrative skills', 'Lesson wrap-up'],
    bulkFormat: [
      'Story prompt: written in the Story Prompt field',
      'Word bank: one word per line in bulk add',
    ],
  },
  {
    slug: 'roleplay-quest',
    name: 'Roleplay Quest',
    description: 'Students take on roles in a realistic scenario. Each role has a private description and a secret goal to pursue.',
    category: 'simulation',
    emoji: '🎭',
    howItWorks: [
      'Scenario shown to all players',
      'Each student receives a private role card with their objective',
      'They negotiate, discuss, or present toward a resolution',
      'No script — the dynamic emerges naturally',
    ],
    bestFor: ['Business simulations', 'Negotiation practice', 'Conflict resolution', 'Decision making'],
    example: 'A product launch meeting where each stakeholder has different priorities and hidden constraints',
    bulkFormat: ['Role Name | Role Description | Secret Goal'],
  },
  {
    slug: 'hidden-role',
    name: 'Hidden Role',
    description: 'Players receive secret roles — nobody knows who has which. Discussion reveals hidden agendas and tests strategic communication.',
    category: 'simulation',
    emoji: '🕵️',
    howItWorks: [
      'Role cards distributed randomly (3+ roles needed)',
      'Players discuss without revealing their role',
      'The dynamic emerges naturally from different agendas',
      'Works best with 3-8 participants — one role each',
    ],
    bestFor: ['Strategic communication', 'Deduction', 'Trust-building', 'Complex group dynamics'],
    example: 'Alliance negotiation where one party has hidden licensing goals the other doesn\'t know about',
    bulkFormat: ['Role Name | Role Description | Behavioral Constraints'],
  },
  {
    slug: 'mission-briefing',
    name: 'Mission Briefing',
    description: 'Each player receives a private briefing with secret objectives and behavioral constraints. Structured negotiation follows.',
    category: 'simulation',
    emoji: '📋',
    howItWorks: [
      'Shared scenario visible to all',
      'Private role cards with secret goals distributed',
      'Players pursue their objectives while staying in character',
      'Tutor observes and facilitates',
    ],
    bestFor: ['Negotiation', 'Conflict resolution', 'Crisis management', 'Stakeholder meetings'],
    example: 'Budget review where CFO, Sales, Operations, and CEO each have different financial priorities',
    bulkFormat: ['Role Name | Secret Objectives | Behavioral Constraints'],
  },
  {
    slug: 'drama-event',
    name: 'Drama Event',
    description: 'A scenario unfolds in real time. The tutor triggers unexpected events that students must respond to — on the spot.',
    category: 'simulation',
    emoji: '🎬',
    howItWorks: [
      'Opening scenario set',
      'Students begin discussion or roleplay',
      'Tutor draws event cards (Twist, Pressure, Crisis, Opportunity, Revelation, Constraint, Decision)',
      'Students adapt and respond to each new development',
    ],
    bestFor: ['Crisis management', 'Improvisational speaking', 'Decision making under pressure', 'High-stakes scenarios'],
    example: 'A product launch presentation where the CFO suddenly joins, the demo crashes, and a competitor announces the same product',
    bulkFormat: [
      'Event Type | Event description (one event per line, pipe separated)',
      'Event types: Twist | Pressure | Conflict | Revelation | Constraint | Decision | Crisis | Opportunity',
    ],
  },
  {
    slug: 'lesson-board',
    name: 'Lesson Board',
    description: 'A live shared whiteboard. Tutor draws, writes, and explains in real time. Students watch live. Available throughout the entire lesson.',
    category: 'teaching-tool',
    emoji: '📋',
    howItWorks: [
      'Tutor opens the board (as an activity or via the Board button anytime during the lesson)',
      'Draws diagrams, writes vocabulary, or explains concepts',
      'Students see everything in real time',
      'Board can be prepared before class',
    ],
    bestFor: ['Grammar explanation', 'Mind maps', 'Vocabulary diagrams', 'Visual explanations', 'Brainstorming'],
    example: 'Drawing a negotiation framework on the board while explaining each stage verbally',
  },
  {
    slug: 'sorting',
    name: 'Sorting',
    description: 'Students drag words, sentences, or ideas into the correct category. Set up 2-3 categories and let students sort — alone or together.',
    category: 'vocabulary',
    emoji: '🗂️',
    howItWorks: [
      'Tutor creates 2-3 categories and adds blocks (words, sentences, or ideas) to each',
      'Blocks are shuffled at the start of the session',
      'Students drag each block into the category they think it belongs to',
      'Individual mode: everyone sorts on their own screen, tutor sees every result',
      'Shared mode: the whole class sorts one board together in real time',
    ],
    bestFor: ['Vocabulary categorization', 'Grammar structures (regular vs irregular)', 'Idea grouping', 'Parts of speech'],
    example: 'Sorting food vocabulary into "Fruits", "Vegetables", and "Grains" categories',
  },
  {
    slug: 'sequence',
    name: 'Sequence',
    description: 'Students drag shuffled words, sentences, or steps into the correct order. Great for grammar word order and process/story sequencing.',
    category: 'grammar',
    emoji: '🔢',
    howItWorks: [
      'Tutor adds blocks (words, sentences, or steps) in the correct order',
      'Blocks are shuffled at the start of the session',
      'Students drag them back into what they believe is the right order',
      'Individual mode: everyone arranges their own copy, tutor sees every result',
      'Shared mode: the whole class arranges one sequence together in real time',
    ],
    bestFor: ['Word order in sentences', 'Story/process sequencing', 'Step-by-step instructions', 'Timeline events'],
    example: 'Arranging the steps of a business email (greeting, purpose, details, call to action, sign-off) in order',
  },
  {
    slug: 'word-cards',
    name: 'Word Cards',
    description: 'Classic two-sided flashcards. Students flip each card and self-check what they knew. Individual practice only — no shared mode.',
    category: 'vocabulary',
    emoji: '🗃️',
    howItWorks: [
      'Tutor creates two-sided cards: a front (word, sentence, or question) and a back (definition, translation, or answer)',
      'Student taps a card to flip it and reveal the back',
      'Student self-checks: "Knew it" or "Didn\'t know"',
      'Tutor sees every student\'s self-check results at the end',
    ],
    bestFor: ['Vocabulary drilling', 'Translation practice', 'Self-paced review', 'Spaced repetition warm-ups'],
    example: 'Flashcards with an English idiom on the front and its meaning on the back',
    bulkFormat: ['Front | Back'],
  },
]

export function getMechanicBySlug(slug: string): TeachingLabMechanic | undefined {
  return TEACHING_LAB_MECHANICS.find((m) => m.slug === slug)
}
