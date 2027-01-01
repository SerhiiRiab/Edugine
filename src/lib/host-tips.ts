// Tips for the host of a live lesson: a short card over the host panel when
// an activity starts (SessionHostView), so a tutor running a mechanic for the
// first time knows what the students see, what the panel shows and when to
// move on. Staff UI, so English; students never see them.
//
// Keyed by `mechanic_id:mode` with the mode the session really runs
// (effectiveMode), so a one-mode mechanic has one key; plus `lesson_words`
// for the words step (115). Button names in quotes are the panel's own.
// A tutor can hide one tip for good or switch them all off
// (profiles.host_tips_off / host_tips_hidden, 117; lib/actions/host-tips.ts).

import { allowedModes, effectiveMode } from '@/lib/mechanics/activity-mode-capabilities'

export interface HostTip {
  title: string
  /** What the students see. */
  students: string
  /** What the host sees. */
  you: string
  /** What to do, and when to move on. */
  next: string
  /** The panel's buttons in the order you use them: [label, what it does]. */
  buttons: [string, string][]
}

/** The words step between activities (lessons.vocabulary_after). */
export const LESSON_WORDS_TIP_KEY = 'lesson_words'

const contentBlock: HostTip = {
  title: 'Reading / Video',
  students: 'Everyone sees the same text or video; discussion questions and True / False cards come up when you start them.',
  you: 'The material, then the questions one by one and who has finished reading or watching.',
  next: 'Give them time to read or watch, then "Start Discussion" or "Start Comprehension Check" ("Reveal Answer" after each card). Then "Next activity →".',
  buttons: [
    ['Start Discussion', 'shows the discussion questions to everyone, one by one'],
    ['End Discussion', 'closes the questions'],
    ['Start Comprehension Check', 'starts the True / False cards'],
    ['Reveal Answer', 'shows the answer to the current card'],
    ['Next activity →', 'moves everyone to the next activity (on the last one: «Finish lesson!»)'],
  ],
}

export const HOST_TIPS: Record<string, HostTip> = {
  [LESSON_WORDS_TIP_KEY]: {
    title: 'Lesson words',
    students: 'Every student sees the lesson\'s words with translations and examples, and can add them to My Vocabulary.',
    you: 'The same word cards, shown to everyone right now.',
    next: 'Go through the words together (say them, ask for an example), then "Next activity →". "Hide for everyone" closes them.',
    buttons: [
      ['Next activity →', 'hides the words and starts the next activity'],
      ['Hide for everyone', 'closes the words on every screen; «Vocabulary» in the top bar shows them again'],
    ],
  },

  // ── Individual practice (each student at their own pace) ──────────────────
  'swipe_battle:individual': {
    title: 'Swipe Battle',
    students: 'Each student swipes cards right (correct / agree) or left (wrong / disagree) at their own pace.',
    you: 'Every student\'s score live; click a student to see their recent answers.',
    next: 'Note the cards many got wrong to discuss. Move on when most have finished: "Next activity →".',
    buttons: [
      ['a student\'s card', 'shows that student\'s recent answers'],
      ['Next activity →', 'moves everyone to the next activity (on the last one: «Finish lesson!»)'],
    ],
  },
  'speed_match:individual': {
    title: 'Speed Match',
    students: 'Each student matches pairs on their own screen against the clock.',
    you: 'Each student\'s progress and score; "Show pairs" shows the answer key.',
    next: 'When most have "Finished", go over tricky pairs, then "Next activity →".',
    buttons: [
      ['Show pairs', 'shows you the answer key (students don\'t see it)'],
      ['Next activity →', 'moves everyone to the next activity (on the last one: «Finish lesson!»)'],
    ],
  },
  'fill_the_gap:individual': {
    title: 'Fill the Gap',
    students: 'Students type the missing words at their own pace.',
    you: 'Each student\'s fills live, green / red after Check.',
    next: 'Move on when most rows say "Done": "Next activity →".',
    buttons: [
      ['Next activity →', 'moves everyone to the next activity (on the last one: «Finish lesson!»)'],
    ],
  },
  'sentence_builder:individual': {
    title: 'Sentence Builder',
    students: 'Students build each sentence from word tiles at their own pace; some tiles are extra.',
    you: 'The task each student is on, the correct sentence and their answer, green / red after Check.',
    next: 'Use the breakdown at the end to discuss wrong word orders. Move on when most say "Done": "Next activity →".',
    buttons: [
      ['Next activity →', 'moves everyone to the next activity (on the last one: «Finish lesson!»)'],
    ],
  },
  'odd_one_out:individual': {
    title: 'Odd One Out',
    students: 'Students see 3–6 words and tap the one that doesn\'t belong, at their own pace; then they see why.',
    you: 'The words each student sees, the word they tapped and the odd one with why, green / red.',
    next: 'The value is in "why": ask a few students to explain their choice — another answer can be fine if they can defend it. Move on with "Next activity →".',
    buttons: [
      ['Next activity →', 'moves everyone to the next activity (on the last one: «Finish lesson!»)'],
    ],
  },
  'word_formation:individual': {
    title: 'Word Formation',
    students: 'Students see a sentence with a gap and a word in capitals and type its right form, at their own pace.',
    you: 'The sentence each student is on, what they typed and the right form, green / red after Check.',
    next: 'Collect the wrong forms on the board (successfull, succesful…) and go over the suffixes. Move on when most say "Done": "Next activity →".',
    buttons: [
      ['Next activity →', 'moves everyone to the next activity (on the last one: «Finish lesson!»)'],
    ],
  },
  'rephrase:individual': {
    title: 'Rephrase',
    students: 'Students see a sentence, a key word and a second sentence with a gap; they fill the gap with 2–5 words using the key word, at their own pace.',
    you: 'The task each student is on, what they wrote and the answer, green / red after Check.',
    next: 'A different answer can still be right: read wrong ones aloud and decide together; add good alternatives to the activity later. Move on with "Next activity →".',
    buttons: [
      ['Next activity →', 'moves everyone to the next activity (on the last one: «Finish lesson!»)'],
    ],
  },
  'dialogue_path:individual': {
    title: 'Dialogue Path',
    students: 'Each student walks through a conversation: the other person speaks, they pick a reply, see the reaction and a tip; good replies lift the mood, some replies jump to another branch or ending.',
    you: 'On top, how many students chose each reply at every step (green = best, amber = OK, red = poor). Below, each student\'s route, mood and ending.',
    next: 'When most are done, go over the step where many chose a poor reply: why does it sound rude or unclear? Ask a pair to act out the best route aloud. Then "Next activity →".',
    buttons: [
      ['Next activity →', 'moves everyone to the next activity (on the last one: «Finish lesson!»)'],
    ],
  },
  'complete_chat:individual': {
    title: 'Complete the Chat',
    students: 'Students read a short messenger chat and give the next reply — pick it from options or write it — at their own pace.',
    you: 'The last message each student is answering, their reply and the best one, green / red.',
    next: 'Go over chats many got wrong: why does that reply sound natural? Move on when most say "Done": "Next activity →".',
    buttons: [
      ['Next activity →', 'moves everyone to the next activity (on the last one: «Finish lesson!»)'],
    ],
  },
  'label_it:individual': {
    title: 'Label It',
    students: 'Students see the picture with numbered points; one point pulses at a time and they pick its word from the bank (or type it), at their own pace.',
    you: 'The picture with every answer on it, then per student the point they are on, their word and the right one, green / red after Check.',
    next: 'Show the picture on your screen and go over the points many got wrong. Move on when most say "Done": "Next activity →".',
    buttons: [
      ['Next activity →', 'moves everyone to the next activity (on the last one: «Finish lesson!»)'],
    ],
  },
  'translate_it:individual': {
    title: 'Translate It',
    students: 'Students see a sentence in their own language and build it in English from word tiles (some are extra), or type it, at their own pace.',
    you: 'The sentence each student is on, what they built and the correct English, green / red after Check.',
    next: 'Go over sentences many got wrong: what made the English different? Move on when most say "Done": "Next activity →".',
    buttons: [
      ['Next activity →', 'moves everyone to the next activity (on the last one: «Finish lesson!»)'],
    ],
  },
  'listen_type:individual': {
    title: 'Listen & Type',
    students: 'Students play each recording on their own device (as often as they like, also slower) and type the phrase or build it from tiles.',
    you: 'The phrase each student is on, what they typed, green / red after Check. Phrases with no recording are listed on top — read those aloud.',
    next: 'Ask students to use headphones. Go over phrases many got wrong. Move on when most say "Done": "Next activity →".',
    buttons: [
      ['Next activity →', 'moves everyone to the next activity (on the last one: «Finish lesson!»)'],
    ],
  },
  'listen_quiz:individual': {
    title: 'Listening Quiz',
    students: 'Students play the recording on their own device (again or slower as often as they like) and answer its questions, one by one.',
    you: 'The question each student is on, the option they picked, green / red. A recording that is missing shows its script on top — read it aloud.',
    next: 'Ask students to use headphones. Go over questions many got wrong — play that part again together. Move on when most say "Done": "Next activity →".',
    buttons: [
      ['Next activity →', 'moves everyone to the next activity (on the last one: «Finish lesson!»)'],
    ],
  },
  'listen_choose:individual': {
    title: 'Listen & Choose',
    students: 'Students play each short phrase on their own device (again or slower as often as they like) and pick what they heard — or what it means.',
    you: 'The phrase each student is on, the option they picked, green / red. Phrases with no recording are listed on top — read those aloud.',
    next: 'Ask students to use headphones. Say tricky pairs again together (I like / I\'d like). Move on when most say "Done": "Next activity →".',
    buttons: [
      ['Next activity →', 'moves everyone to the next activity (on the last one: «Finish lesson!»)'],
    ],
  },
  'use_the_word:individual': {
    title: 'Use the Word',
    students: 'Each student gets a card on their own device: a word or phrase and a task with it. They answer aloud — to you or a partner — and press «Done».',
    you: 'The card each student is on (word + task) and how many they have done. Nothing is scored.',
    next: 'Pair students up or call on them one by one; listen and correct gently. Move on when most are done: "Next activity →".',
    buttons: [
      ['Next activity →', 'moves everyone to the next activity (on the last one: «Finish lesson!»)'],
    ],
  },
  'listen_match:individual': {
    title: 'Listen & Match',
    students: 'Students play the recordings one by one on their own device and pick each one\'s word or phrase; the choice gets smaller as they go, but never below 3.',
    you: 'The recording each student is on, what they picked, green / red. Recordings that are missing are listed on top — read those aloud.',
    next: 'Ask students to use headphones. Play pairs many mixed up again together. Move on when most say "Done": "Next activity →".',
    buttons: [
      ['Next activity →', 'moves everyone to the next activity (on the last one: «Finish lesson!»)'],
    ],
  },
  'find_the_mistake:individual': {
    title: 'Find the Mistake',
    students: 'Students tap the wrong word in each sentence at their own pace (a two-word mistake: either word).',
    you: 'The sentence each student is on, the correction and the word they picked, green / red.',
    next: 'Discuss the rule behind the mistakes most missed. Move on when most say "Done": "Next activity →".',
    buttons: [
      ['Next activity →', 'moves everyone to the next activity (on the last one: «Finish lesson!»)'],
    ],
  },
  'word_cards:individual': {
    title: 'Word Cards',
    students: 'Each student flips cards and marks "Knew it" or "Didn\'t know".',
    you: 'Each student\'s progress and their self-check results.',
    next: 'Ask about the cards many didn\'t know. Move on when most say "Done": "Next activity →".',
    buttons: [
      ['Next activity →', 'moves everyone to the next activity (on the last one: «Finish lesson!»)'],
    ],
  },
  'true_false:individual': {
    title: 'True / False',
    students: 'Each student answers the statements on their own, at their own pace.',
    you: 'Each student\'s progress and score.',
    next: 'Move on when most say "Done": "Next activity →". Discuss the statements many got wrong.',
    buttons: [
      ['Next activity →', 'moves everyone to the next activity (on the last one: «Finish lesson!»)'],
    ],
  },
  'true_false:vote': {
    title: 'True / False · vote',
    students: 'Everyone sees the same statement and votes.',
    you: 'Who has voted ("n/N answered").',
    next: 'When everyone has voted, press "Show Results", discuss, then "Next Question →".',
    buttons: [
      ['Show Results', 'shows everyone the right answer and how the class voted'],
      ['Next Question →', 'the next statement for everyone'],
      ['Next activity →', 'moves everyone to the next activity (on the last one: «Finish lesson!»)'],
    ],
  },
  'multiple_choice:individual': {
    title: 'Multiple Choice',
    students: 'Each student answers the questions on their own, at their own pace.',
    you: 'Each student\'s progress and score.',
    next: 'Move on when most say "Done": "Next activity →". Go over the questions many missed.',
    buttons: [
      ['Next activity →', 'moves everyone to the next activity (on the last one: «Finish lesson!»)'],
    ],
  },
  'multiple_choice:vote': {
    title: 'Multiple Choice · vote',
    students: 'Everyone sees the same question and picks an option.',
    you: 'Who has voted ("n/N answered").',
    next: 'When everyone has voted, press "Show Results", discuss the wrong options, then "Next Question →".',
    buttons: [
      ['Show Results', 'shows everyone the right answer and how the class voted'],
      ['Next Question →', 'the next question for everyone'],
      ['Next activity →', 'moves everyone to the next activity (on the last one: «Finish lesson!»)'],
    ],
  },
  'word_choice:individual': {
    title: 'Word Choice',
    students: 'Each student picks the right word for every gap at their own pace.',
    you: 'Each student\'s choices and score.',
    next: 'Move on when most say "Done": "Next activity →". Ask why the other options are wrong.',
    buttons: [
      ['Next activity →', 'moves everyone to the next activity (on the last one: «Finish lesson!»)'],
    ],
  },
  'word_choice:shared': {
    title: 'Word Choice · together',
    students: 'The whole class fills one text together: any student\'s choice shows for everyone.',
    you: 'The shared text as it is filled, how many gaps are right so far (only you see it) and the answers.',
    next: 'Let the class agree on each gap, then "Show Answers", discuss, and "Next activity →".',
    buttons: [
      ['Show Answers', 'marks every gap right / wrong on all screens'],
      ['Next activity →', 'moves everyone to the next activity (on the last one: «Finish lesson!»)'],
    ],
  },
  'word_bank:individual': {
    title: 'Word Bank',
    students: 'Each student puts words from the bank into the gaps, then submits.',
    you: 'How many submitted and which gaps the class missed; the text with the answers; each student\'s text with the words they placed, live, green / red once they submit.',
    next: 'Move on when most say "Submitted": "Next activity →".',
    buttons: [
      ['Next activity →', 'moves everyone to the next activity (on the last one: «Finish lesson!»)'],
    ],
  },
  'word_bank:shared': {
    title: 'Word Bank · together',
    students: 'The whole class fills one text together: any student can place or remove a word.',
    you: 'The shared text as it is filled, how many gaps are right so far (only you see it) and the answers.',
    next: 'When the gaps are filled and agreed, "Show Answers", discuss, then "Next activity →".',
    buttons: [
      ['Show Answers', 'marks every gap right / wrong on all screens'],
      ['Next activity →', 'moves everyone to the next activity (on the last one: «Finish lesson!»)'],
    ],
  },
  'correct_the_mistake:individual': {
    title: 'Correct the Mistake',
    students: 'Everyone gets the same sentence and types the correction.',
    you: 'The correct answer and each student\'s text as they type, then "Checked".',
    next: 'When most have checked, discuss, then "Next sentence →"; after the last one "Show results →".',
    buttons: [
      ['Next sentence →', 'the next sentence for everyone'],
      ['Show results →', 'after the last sentence: everyone\'s results'],
      ['Next activity →', 'moves everyone to the next activity (on the last one: «Finish lesson!»)'],
    ],
  },
  'correct_the_mistake:shared': {
    title: 'Correct the Mistake · together',
    students: 'The class corrects the sentences together on one shared screen.',
    you: 'The shared corrections as they are typed.',
    next: 'When the class agrees, "Show Answers", discuss the rule, then "Next activity →".',
    buttons: [
      ['Show Answers', 'shows the correct sentences on all screens'],
      ['Next activity →', 'moves everyone to the next activity (on the last one: «Finish lesson!»)'],
    ],
  },
  'sorting:individual': {
    title: 'Sorting',
    students: 'Each student drags the blocks into categories on their own screen.',
    you: 'Each student\'s status ("Sorting…") and result once they check.',
    next: 'Move on when most have results: "Next activity →". Discuss blocks many put in the wrong place.',
    buttons: [
      ['Next activity →', 'moves everyone to the next activity (on the last one: «Finish lesson!»)'],
    ],
  },
  'sorting:shared': {
    title: 'Sorting · together',
    students: 'The whole class sorts one board together; any student can move a block.',
    you: 'The shared board live.',
    next: 'When the class agrees, "Check answers", discuss, then "Next activity →".',
    buttons: [
      ['Check answers', 'marks every block right / wrong on all screens'],
      ['Next activity →', 'moves everyone to the next activity (on the last one: «Finish lesson!»)'],
    ],
  },
  'sequence:individual': {
    title: 'Sequence',
    students: 'Each student puts the blocks in order on their own screen, then submits.',
    you: 'Each student\'s order live ("Ordering…"); green / red positions once they submit.',
    next: 'Move on when most have submitted: "Next activity →".',
    buttons: [
      ['Next activity →', 'moves everyone to the next activity (on the last one: «Finish lesson!»)'],
    ],
  },
  'sequence:shared': {
    title: 'Sequence · together',
    students: 'The whole class orders one list together; any student can move a block.',
    you: 'The shared list live.',
    next: 'When the class agrees, "Check order", discuss, then "Next activity →".',
    buttons: [
      ['Check order', 'marks every position right / wrong on all screens'],
      ['Next activity →', 'moves everyone to the next activity (on the last one: «Finish lesson!»)'],
    ],
  },
  'content_block:individual': contentBlock,
  'content_block:shared': contentBlock,

  // ── Speaking and group work (you lead) ────────────────────────────────────
  'talk_time:shared': {
    title: 'Talk Time',
    students: 'The question, whose turn it is and the timer; the next student is told they are next.',
    you: 'The speaker, the question and the timer, the turn order and the time per turn.',
    next: 'One student: no timer by default, just talk. Group: 90 s each; "Start", then "Next turn" (next timer starts after 5 s).',
    buttons: [
      ['Start', 'starts the speaker\'s timer after a 5-second get ready (Pause / Resume)'],
      ['Next turn', 'the next student; their timer starts by itself after 5 s'],
      ['a student\'s name', 'gives that student the turn'],
      ['Next question', 'a new question for the same speaker'],
      ['Reset', 'back to the full time'],
      ['No timer', 'turns the clock off (Time per turn); 30 s – 2 min turn it on'],
      ['Finish Talk Time', 'ends the activity'],
      ['Next activity →', 'moves everyone to the next activity (on the last one: «Finish lesson!»)'],
    ],
  },
  'story_builder:shared': {
    title: 'Story Builder',
    students: 'A story prompt and target words; students write the story in turns.',
    you: 'The story as it grows, who is writing and the target words used.',
    next: '"Skip turn" if someone is stuck. "Finish story" when it is done, then read it aloud together.',
    buttons: [
      ['Skip turn', 'passes the turn if the writer is stuck'],
      ['Finish story', 'ends the writing; then read the story together'],
      ['Next activity →', 'moves everyone to the next activity (on the last one: «Finish lesson!»)'],
    ],
  },
  'speed_debate:shared': {
    title: 'Speed Debate',
    students: 'A statement and the side each student argues, with a timer.',
    you: 'The statement, positions and the timer.',
    next: '"Start Debate", keep it short and fast. "Finish debate" when the statements are done.',
    buttons: [
      ['Start Debate', 'shows the statement and positions'],
      ['Start', 'starts the timer (Pause / Resume, Reset)'],
      ['Next speaker', 'the next speaker; their time starts after a 5-second get ready'],
      ['a student\'s name', 'gives that student the turn'],
      ['Next statement', 'a new statement'],
      ['Finish debate', 'ends the activity'],
      ['Next activity →', 'moves everyone to the next activity (on the last one: «Finish lesson!»)'],
    ],
  },
  'debate_roulette:shared': {
    title: 'Debate Roulette',
    students: 'The wheel spins to a topic and a side (For / Against) for the speaker.',
    you: 'The wheel, the speaker and the timer.',
    next: 'It opens on the wheel. Spin for each speaker, then "Next student" after they speak. No timer unless you pick one.',
    buttons: [
      ['Spin for', 'picks a topic and side for the speaker (with a timer picked, it starts after a 5-second get ready)'],
      ['Next student', 'the next speaker (a fresh spin)'],
      ['a student\'s name', 'gives that student the turn'],
      ['Reset', 'starts the round again'],
      ['Start Debate Roulette', 'only if nobody had joined when you opened it'],
      ['Next activity →', 'moves everyone to the next activity (on the last one: «Finish lesson!»)'],
    ],
  },
  'speaking_challenge:shared': {
    title: 'Speaking Challenge',
    students: 'A card appears, labelled with what to do: use this word / phrase, finish this sentence or talk about this. The student whose turn it is speaks; the others listen.',
    you: 'The card, the turn order and the timers. It starts by itself as soon as you open it; topic cards stay for the whole turn.',
    next: '"Got it!" when they used it well, "Next Word" to skip, "Next Student" to pass. Change the timing at the bottom. "Next activity →" when all have had turns.',
    buttons: [
      ['Got it!', 'the student used the word well: next word'],
      ['Next Word', 'skips to another word'],
      ['Next Student', 'passes the turn'],
      ['New card every', 'changes how often a new card appears, while it runs'],
      ['Each student speaks', 'changes how long each turn lasts'],
      ['Start Challenge', 'only if nobody had joined when you opened it'],
      ['Next activity →', 'moves everyone to the next activity (on the last one: «Finish lesson!»)'],
    ],
  },

  'taboo:shared': {
    title: 'Taboo',
    students: 'The describer sees the word and the forbidden words; the others guess.',
    you: 'The word, who is describing, the timer and scores. It starts as soon as you open it.',
    next: 'Starts by itself. "Next word / Skip" after a guess, "Mistake (forbidden word used)" if they slip, "Next player" (5 s to get ready).',
    buttons: [
      ['Next word / Skip', 'after a correct guess, or to skip'],
      ['Mistake (forbidden word used)', 'the describer said a forbidden word'],
      ['Next player', 'the next describer; their time starts after a 5-second get ready'],
      ['a student\'s name', 'gives that student the turn'],
      ['End Game', 'shows the final scores'],
      ['Start Game', 'only if nobody had joined when you opened it'],
      ['Next activity →', 'moves everyone to the next activity (on the last one: «Finish lesson!»)'],
    ],
  },
  'elevator_pitch:shared': {
    title: 'Elevator Pitch',
    students: 'The topic, the useful phrases and the timer while one student pitches.',
    you: 'The pitcher, the timer and the phrases.',
    next: 'No timer by default: let them pitch, give quick feedback, then "Next pitcher". Then "Next activity →".',
    buttons: [
      ['Start pitch', 'starts the pitcher\'s timer, when you picked one (5 s to get ready)'],
      ['No timer', 'or 30s–2min: the time per pitch'],
      ['Next pitcher', 'the next student'],
      ['a student\'s name', 'gives that student the turn'],
      ['Assign a topic', 'opens the topic list to change the topic'],
      ['End Game', 'ends the pitches'],
      ['Next activity →', 'moves everyone to the next activity (on the last one: «Finish lesson!»)'],
    ],
  },
  'roleplay_quest:shared': {
    title: 'Roleplay Quest',
    students: 'The scenario for all and a private role card with a goal for each student.',
    you: 'The roles, who took which, and the timer.',
    next: 'Let everyone take a role, then "Start Roleplay". Step in only to keep it going; "Finish roleplay" and discuss.',
    buttons: [
      ['Start Roleplay', 'starts once the roles are taken'],
      ['Pause', 'stops the timer for a moment'],
      ['Finish roleplay', 'ends it; then discuss the goals'],
      ['Next activity →', 'moves everyone to the next activity (on the last one: «Finish lesson!»)'],
    ],
  },
  'hidden_role:shared': {
    title: 'Hidden Role',
    students: 'Each student gets a secret role; they discuss without revealing it, then vote.',
    you: 'Every role (only you), who is ready and who has voted.',
    next: '"Start Discussion", then "Go to Voting"; when all have voted, "Reveal Roles!" and talk it over.',
    buttons: [
      ['Take →', 'takes a free role yourself, to play along'],
      ['Start Discussion', 'everyone starts talking in role'],
      ['Go to Voting', 'students vote for the spy'],
      ['Reveal Roles!', 'shows every role to everyone'],
      ['Reset', 'deals the roles again'],
      ['Next activity →', 'moves everyone to the next activity (on the last one: «Finish lesson!»)'],
    ],
  },
  'mission_briefing:shared': {
    title: 'Mission Briefing',
    students: 'A shared scenario and private intel for each student; they must coordinate by talking.',
    you: 'Everyone\'s intel and the mission timer; "Inject Event" adds a twist.',
    next: '"Start Mission", then "Time\'s Up → Decision"; when they have decided, mark "Mission Complete" or "Mission Failed" and discuss.',
    buttons: [
      ['Start (Everyone Ready?)', 'students read their private intel'],
      ['Start Mission', 'starts the mission and its timer'],
      ['Inject Event', 'type a twist and press «Send to all»'],
      ['Time\'s Up → Decision', 'stops the mission for the verdict'],
      ['Mission Complete', 'or «Mission Failed»: shows the result to all'],
      ['Next activity →', 'moves everyone to the next activity (on the last one: «Finish lesson!»)'],
    ],
  },
  'drama_event:shared': {
    title: 'Drama Event',
    students: 'The scenario, then each event you draw; they react and decide together.',
    you: 'The scenario, the events and the timer.',
    next: 'The scenario is on every screen at once. Let them talk, then "Draw an event" when the talk slows ("Next event ⚡"). "End Scenario" to finish.',
    buttons: [
      ['Draw an event', 'a random event for the class to react to'],
      ['Choose manually ▼', 'pick the event yourself'],
      ['End Scenario', 'ends the scenario'],
      ['Next activity →', 'moves everyone to the next activity (on the last one: «Finish lesson!»)'],
    ],
  },
  'jigsaw_reading:shared': {
    title: 'Jigsaw Reading',
    students: 'Each student claims and reads a different fragment, then shares it with the group.',
    you: 'Who has which fragment, the read / share timers, then the questions.',
    next: '"Start Reading" once fragments are claimed, then "Start Sharing", then "Start Questions" ("Next question"). "Finish Activity" at the end.',
    buttons: [
      ['Start Reading', 'everyone reads their own fragment'],
      ['Start Sharing', 'students tell the others about their part'],
      ['Start Questions', 'the discussion questions, one by one'],
      ['Show suggested answer', 'shows a model answer'],
      ['Next question', 'the next question'],
      ['Finish Activity', 'ends the activity'],
      ['Next activity →', 'moves everyone to the next activity (on the last one: «Finish lesson!»)'],
    ],
  },
  'case_study:shared': {
    title: 'Case Study',
    students: 'First the case and their role. Then the open stage: task, its facts, tap-to-use phrases, notes. The case and earlier stages fold into rows; later ones are locked.',
    you: 'The case, the open stage with your tip, each note as it is typed, who hasn\'t written yet.',
    next: 'After reading, "Start stage 1 →". A few minutes per stage (timer optional), discuss, "Show to class" a good note, then "Open next stage →"; at the end "Finish case".',
    buttons: [
      ['Start stage 1 →', 'after reading: opens the first stage for everyone'],
      ['a timer button', '3 / 5 / 7 / 10 min on every screen; «Stop timer» stops it'],
      ['Show to class', 'puts that student\'s note on every screen («Hide from class» takes it off)'],
      ['Open next stage →', 'unlocks the next stage for everyone'],
      ['Finish case', 'closes the notes and shows everyone the full case'],
      ['Next activity →', 'moves everyone to the next activity (on the last one: «Finish lesson!»)'],
    ],
  },
  'predict_verify:shared': {
    title: 'Predict & Verify',
    students: 'A headline first; they predict, then read the full text and compare.',
    you: 'The predictions, the timers and the discussion questions.',
    next: 'Collect predictions, "Reveal Text", then "Start Discussion" ("Next Question"). "Finish Activity" at the end.',
    buttons: [
      ['Start predict timer', 'time to write predictions'],
      ['Reveal Text', 'shows the full text to everyone'],
      ['Start Discussion', 'the questions, one by one'],
      ['Next Question', 'the next question'],
      ['Next Article', 'the next headline, if there are several'],
      ['Finish Activity', 'ends the activity'],
      ['Next activity →', 'moves everyone to the next activity (on the last one: «Finish lesson!»)'],
    ],
  },
  'lesson_board:shared': {
    title: 'Lesson Board',
    students: 'A shared whiteboard: they see everything you draw and can draw too.',
    you: 'The same board with the drawing tools.',
    next: 'Explain on the board, then "Next activity →".',
    buttons: [
      ['Next activity →', 'moves everyone to the next activity (on the last one: «Finish lesson!»)'],
    ],
  },
}

/** The tip key for an activity, by the mode it really runs in. */
export function hostTipKey(mechanicId: string, mode: string | null | undefined): string {
  return `${mechanicId}:${effectiveMode(mechanicId, mode)}`
}

/** Every key a mechanic can have (one per mode it supports). */
export function hostTipKeysFor(mechanicId: string): string[] {
  return allowedModes(mechanicId).map(m => `${mechanicId}:${m}`)
}

export interface HostTipPrefs {
  /** «Show what to do in live lessons» unticked: no guide above the panel. */
  off: boolean
}
