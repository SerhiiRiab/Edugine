import {
  Target, Zap, BookText, Mic, Mic2, MessageCircle, Theater, Gamepad2, CheckSquare, ListChecks,
  PenLine, Library, Clapperboard, ToggleLeft, PencilRuler, Blocks, MousePointerClick, Sparkles,
  Ban, ArrowUpRight, Puzzle, Search, Presentation, FolderKanban, ListOrdered, Layers, Headphones, Languages, Tags, MessagesSquare, Route, CircleSlash, Shapes, Repeat2, Briefcase,
} from 'lucide-react'
import type { MechanicId } from './types'

// One place for how a mechanic is named and badged on public pages (Public
// Lessons cards, the lesson preview). Typed as a full Record<MechanicId>, so a
// new mechanic without an entry fails the build instead of showing its raw id.
// (The tutor screens still keep their own copies.)

export type MechanicMeta = {
  label: string
  Icon: React.ComponentType<{ className?: string }>
  /** Badge colours (Tailwind classes) */
  classes: string
}

export const MECHANIC_META: Record<MechanicId, MechanicMeta> = {
  swipe_battle:        { label: 'Swipe Battle',        Icon: Target,            classes: 'bg-violet-100 text-violet-700' },
  speed_match:         { label: 'Speed Match',         Icon: Zap,               classes: 'bg-sky-100 text-sky-700' },
  story_builder:       { label: 'Story Builder',       Icon: BookText,          classes: 'bg-teal-100 text-teal-700' },
  talk_time:           { label: 'Talk Time',           Icon: Mic,               classes: 'bg-emerald-100 text-emerald-700' },
  speed_debate:        { label: 'Speed Debate',        Icon: MessageCircle,     classes: 'bg-blue-100 text-blue-700' },
  roleplay_quest:      { label: 'Roleplay Quest',      Icon: Theater,           classes: 'bg-orange-100 text-orange-700' },
  speaking_challenge:  { label: 'Speaking Challenge',  Icon: Mic2,              classes: 'bg-emerald-100 text-emerald-700' },
  true_false:          { label: 'True or False',       Icon: CheckSquare,       classes: 'bg-rose-100 text-rose-700' },
  multiple_choice:     { label: 'Multiple Choice',     Icon: ListChecks,        classes: 'bg-rose-100 text-rose-700' },
  fill_the_gap:        { label: 'Fill the Gap',        Icon: PenLine,           classes: 'bg-sky-100 text-sky-700' },
  word_bank:           { label: 'Word Bank',           Icon: Library,           classes: 'bg-violet-100 text-violet-700' },
  content_block:       { label: 'Reading / Video',     Icon: Clapperboard,      classes: 'bg-slate-100 text-slate-600' },
  word_choice:         { label: 'Word Choice',         Icon: ToggleLeft,        classes: 'bg-violet-100 text-violet-700' },
  correct_the_mistake: { label: 'Correct the Mistake', Icon: PencilRuler,       classes: 'bg-sky-100 text-sky-700' },
  sentence_builder:    { label: 'Sentence Builder',    Icon: Blocks,            classes: 'bg-teal-100 text-teal-700' },
  translate_it:        { label: 'Translate It',        Icon: Languages,         classes: 'bg-violet-100 text-violet-700' },
  label_it:            { label: 'Label It',            Icon: Tags,              classes: 'bg-amber-100 text-amber-700' },
  complete_chat:       { label: 'Complete the Chat',   Icon: MessagesSquare,    classes: 'bg-sky-100 text-sky-700' },
  dialogue_path:       { label: 'Dialogue Path',       Icon: Route,             classes: 'bg-fuchsia-100 text-fuchsia-700' },
  odd_one_out: { label: 'Odd One Out', Icon: CircleSlash, classes: 'bg-rose-100 text-rose-700' },
  word_formation: { label: 'Word Formation', Icon: Shapes, classes: 'bg-emerald-100 text-emerald-700' },
  rephrase: { label: 'Rephrase', Icon: Repeat2, classes: 'bg-indigo-100 text-indigo-700' },
  listen_type:         { label: 'Listen & Type',       Icon: Headphones,        classes: 'bg-indigo-100 text-indigo-700' },
  listen_quiz:         { label: 'Listening Quiz',      Icon: Headphones,        classes: 'bg-sky-100 text-sky-700' },
  listen_choose:       { label: 'Listen & Choose',     Icon: Headphones,        classes: 'bg-cyan-100 text-cyan-700' },
  listen_match:        { label: 'Listen & Match',      Icon: Headphones,        classes: 'bg-blue-100 text-blue-700' },
  use_the_word:        { label: 'Use the Word',        Icon: MessageCircle,     classes: 'bg-amber-100 text-amber-700' },
  find_the_mistake:    { label: 'Find the Mistake',    Icon: MousePointerClick, classes: 'bg-amber-100 text-amber-700' },
  debate_roulette:     { label: 'Debate Roulette',     Icon: Gamepad2,          classes: 'bg-purple-100 text-purple-700' },
  hidden_role:         { label: 'Hidden Role',         Icon: Theater,           classes: 'bg-rose-100 text-rose-700' },
  mission_briefing:    { label: 'Mission Briefing',    Icon: Target,            classes: 'bg-violet-100 text-violet-700' },
  drama_event:         { label: 'Drama Event',         Icon: Sparkles,          classes: 'bg-rose-50 text-rose-600' },
  taboo:               { label: 'Taboo',               Icon: Ban,               classes: 'bg-orange-100 text-orange-700' },
  elevator_pitch:      { label: 'Elevator Pitch',      Icon: ArrowUpRight,      classes: 'bg-emerald-100 text-emerald-700' },
  jigsaw_reading:      { label: 'Jigsaw Reading',      Icon: Puzzle,            classes: 'bg-teal-100 text-teal-700' },
  predict_verify:      { label: 'Predict & Verify',    Icon: Search,            classes: 'bg-teal-100 text-teal-700' },
  case_study:          { label: 'Case Study',          Icon: Briefcase,         classes: 'bg-amber-100 text-amber-800' },
  lesson_board:        { label: 'Lesson Board',        Icon: Presentation,      classes: 'bg-slate-100 text-slate-600' },
  sorting:             { label: 'Sorting',             Icon: FolderKanban,      classes: 'bg-amber-100 text-amber-700' },
  sequence:            { label: 'Sequence',            Icon: ListOrdered,       classes: 'bg-indigo-100 text-indigo-700' },
  word_cards:          { label: 'Word Cards',          Icon: Layers,            classes: 'bg-fuchsia-100 text-fuchsia-700' },
}

/** Meta for any id; unknown ids get a neutral badge with a readable label. */
export function mechanicMeta(id: string): MechanicMeta {
  return (MECHANIC_META as Record<string, MechanicMeta>)[id] ?? {
    label: id.replace(/_/g, ' ').replace(/^\w/, c => c.toUpperCase()),
    Icon: Gamepad2,
    classes: 'bg-slate-100 text-slate-600',
  }
}
