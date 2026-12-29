'use client'

import { StudentTestPanel } from '@/components/tutor/student-test-panel'
import { LessonMapCodes } from '@/components/tutor/lesson-map-codes'
import { ActivityMapCode } from '@/components/tutor/activity-map-code'
import { canCarryMapCode } from '@/lib/map/practice'
import { LessonVocabulary } from '@/components/tutor/lesson-vocabulary'
import { readWordsStepOrder, wordsStepSlot, WORDS_STEP_ID, type VocabEntry } from '@/lib/lesson-vocabulary'
import type { MapCodeOption } from '@/lib/map/lesson-codes'
import { useState, useEffect, useRef, useCallback, useTransition } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import {
  ArrowLeft,
  GripVertical,
  Trash2,
  Plus,
  Check,
  AlertCircle,
  Loader2,
  X,
  ChevronLeft,
  Pencil,
  Target,
  Zap,
  BookText,
  Mic, Mic2,
  MessageCircle,
  Theater,
  Gamepad2,
  User,
  Users,
  Timer,
  Rocket,
  CheckCircle2,
  AlertTriangle,
  ClipboardList,
  CheckSquare,
  ListChecks,
  BarChart2,
  PenLine,
  Library,
  ToggleLeft,
  PencilRuler,
  Search,
  ExternalLink,
  Lock,
  Link2,
  Globe,
  Copy,
  Sparkles,
  Ban,
  ArrowUpRight,
  Puzzle,
  Presentation,
  FolderKanban,
  ListOrdered,
  Layers,
  Clapperboard,
  Blocks, MousePointerClick, Headphones, Languages, Tags, MessagesSquare, Route, CircleSlash, Shapes, Repeat2, Briefcase
} from 'lucide-react'
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core'
import {
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
  arrayMove,
} from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import {
  updateLesson,
  updateLessonVisibility,
  getOrCreateShareToken,
  addActivity,
  deleteActivity,
  reorderActivities,
  createLessonBoard,
  updateLessonVocabularyAfter,
} from '@/lib/actions/lessons'
import { updateLessonCover } from '@/lib/actions/lesson-images'
import { ImageUploadField } from './image-upload-field'
import { createLessonSession } from '@/lib/actions/sessions'
import { trackShareLinkCopied } from '@/lib/actions/analytics'
import { searchContentSets } from '@/lib/actions/content-sets'
import { CONTENT_BLOCK_ID, CONTENT_DISPLAY_META, type ContentDisplayType } from '@/lib/mechanics/content-block/display-type'
import { DUPLICATE_LESSON_BOARD_MESSAGE } from '@/lib/mechanics/lesson-board/constants'
import { INDIVIDUAL_ONLY, SHARED_ONLY, TIMER_SUPPORTED } from '@/lib/mechanics/activity-mode-capabilities'
import { isRedirectError } from 'next/dist/client/components/redirect-error'
import { LESSON_DESCRIPTION_MAX } from '@/lib/lesson-limits'
import { MAX_TAGS, normalizeTags, splitTag } from '@/lib/lesson-tags'

// ── Types ────────────────────────────────────────────────────────────────────

type Visibility = 'private' | 'unlisted' | 'public'

interface Lesson {
  id: string
  title: string
  description: string | null
  visibility: Visibility
  share_token: string | null
  slug: string | null
  level: string | null
  tags: string[]
  cover_image_url: string | null
  self_serve?: boolean
}

function generateSlug(text: string): string {
  return text.toLowerCase()
    .replace(/[^a-z0-9\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 60)
}


export interface ActivityRow {
  id: string
  content_set_id: string
  mechanic_id: string
  mode: 'individual' | 'shared' | 'vote'
  position: number
  config: Record<string, unknown>
  content_set_title: string
  content_set_item_count: number
  /** Content Block only: Reading or Video (from content_items.data.type). */
  display_type?: ContentDisplayType | null
}

export interface ContentSetOption {
  id: string
  title: string
  mechanic_id: string
  item_count: number
  display_type?: ContentDisplayType | null
}

type SaveStatus = 'idle' | 'saving' | 'saved' | 'error'

// ── Constants ─────────────────────────────────────────────────────────────────

const MECHANIC_META: Record<string, { label: string; Icon: React.ComponentType<{ className?: string }>; classes: string }> = {
  swipe_battle: {
    label: 'Swipe Battle',
    Icon: Target,
    classes: 'bg-violet-100 text-violet-700 border-violet-200',
  },
  speed_match: {
    label: 'Speed Match',
    Icon: Zap,
    classes: 'bg-sky-100 text-sky-700 border-sky-200',
  },
  story_builder: {
    label: 'Story Builder',
    Icon: BookText,
    classes: 'bg-teal-100 text-teal-700 border-teal-200',
  },
  talk_time: {
    label: 'Talk Time',
    Icon: Mic,
    classes: 'bg-emerald-100 text-emerald-700 border-emerald-200',
  },
  speed_debate: {
    label: 'Speed Debate',
    Icon: MessageCircle,
    classes: 'bg-blue-100 text-blue-700 border-blue-200',
  },
  roleplay_quest: {
    label: 'Roleplay Quest',
    Icon: Theater,
    classes: 'bg-orange-100 text-orange-700 border-orange-200',
  },
  speaking_challenge: {
    label: 'Speaking Challenge',
    Icon: Mic2,
    classes: 'bg-emerald-100 text-emerald-700 border-emerald-200',
  },
  true_false: {
    label: 'True or False',
    Icon: CheckSquare,
    classes: 'bg-rose-100 text-rose-700 border-rose-200',
  },
  multiple_choice: {
    label: 'Multiple Choice',
    Icon: ListChecks,
    classes: 'bg-rose-100 text-rose-700 border-rose-200',
  },
  fill_the_gap: {
    label: 'Fill the Gap',
    Icon: PenLine,
    classes: 'bg-sky-100 text-sky-700 border-sky-200',
  },
  word_bank: {
    label: 'Word Bank',
    Icon: Library,
    classes: 'bg-violet-100 text-violet-700 border-violet-200',
  },
  word_choice: {
    label: 'Word Choice',
    Icon: ToggleLeft,
    classes: 'bg-violet-100 text-violet-700 border-violet-200',
  },
  correct_the_mistake: {
    label: 'Correct the Mistake',
    Icon: PencilRuler,
    classes: 'bg-sky-100 text-sky-700 border-sky-200',
  },
  sentence_builder: {
    label: 'Sentence Builder',
    Icon: Blocks,
    classes: 'bg-teal-100 text-teal-700 border-teal-200',
  },
  translate_it: {
    label: 'Translate It',
    Icon: Languages,
    classes: 'bg-violet-100 text-violet-700 border-violet-200',
  },
  label_it: {
    label: 'Label It',
    Icon: Tags,
    classes: 'bg-amber-100 text-amber-700 border-amber-200',
  },
  complete_chat: {
    label: 'Complete the Chat',
    Icon: MessagesSquare,
    classes: 'bg-sky-100 text-sky-700 border-sky-200',
  },
  dialogue_path: {
    label: 'Dialogue Path',
    Icon: Route,
    classes: 'bg-fuchsia-100 text-fuchsia-700 border-fuchsia-200',
  },
  odd_one_out: {
    label: 'Odd One Out',
    Icon: CircleSlash,
    classes: 'bg-rose-100 text-rose-700 border-rose-200',
  },
  word_formation: {
    label: 'Word Formation',
    Icon: Shapes,
    classes: 'bg-emerald-100 text-emerald-700 border-emerald-200',
  },
  rephrase: {
    label: 'Rephrase',
    Icon: Repeat2,
    classes: 'bg-indigo-100 text-indigo-700 border-indigo-200',
  },
  listen_type: {
    label: 'Listen & Type',
    Icon: Headphones,
    classes: 'bg-indigo-100 text-indigo-700 border-indigo-200',
  },
  listen_quiz: {
    label: 'Listening Quiz',
    Icon: Headphones,
    classes: 'bg-sky-100 text-sky-700 border-sky-200',
  },
  listen_choose: {
    label: 'Listen & Choose',
    Icon: Headphones,
    classes: 'bg-cyan-100 text-cyan-700 border-cyan-200',
  },
  use_the_word: {
    label: 'Use the Word',
    Icon: MessageCircle,
    classes: 'bg-amber-100 text-amber-700 border-amber-200',
  },
  listen_match: {
    label: 'Listen & Match',
    Icon: Headphones,
    classes: 'bg-blue-100 text-blue-700 border-blue-200',
  },
  find_the_mistake: {
    label: 'Find the Mistake',
    Icon: MousePointerClick,
    classes: 'bg-amber-100 text-amber-700 border-amber-200',
  },
  debate_roulette: {
    label: 'Debate Roulette',
    Icon: Gamepad2,
    classes: 'bg-purple-100 text-purple-700 border-purple-200',
  },
  hidden_role: {
    label: 'Hidden Role',
    Icon: Theater,
    classes: 'bg-rose-50 text-rose-600 border-rose-300',
  },
  mission_briefing: {
    label: 'Mission Briefing',
    Icon: Target,
    classes: 'bg-violet-100 text-violet-700 border-violet-200',
  },
  drama_event: {
    label: 'Drama Event',
    Icon: Sparkles,
    classes: 'bg-rose-50 text-rose-600 border-rose-300',
  },
  taboo: {
    label: 'Taboo',
    Icon: Ban,
    classes: 'bg-orange-100 text-orange-700 border-orange-200',
  },
  elevator_pitch: {
    label: 'Elevator Pitch',
    Icon: ArrowUpRight,
    classes: 'bg-emerald-100 text-emerald-700 border-emerald-200',
  },
  jigsaw_reading: {
    label: 'Jigsaw Reading',
    Icon: Puzzle,
    classes: 'bg-teal-100 text-teal-700 border-teal-200',
  },
  predict_verify: {
    label: 'Predict & Verify',
    Icon: Search,
    classes: 'bg-teal-100 text-teal-700 border-teal-200',
  },
  case_study: {
    label: 'Case Study',
    Icon: Briefcase,
    classes: 'bg-amber-100 text-amber-800 border-amber-200',
  },
  lesson_board: {
    label: 'Lesson Board',
    Icon: Presentation,
    classes: 'bg-indigo-100 text-indigo-700 border-indigo-200',
  },
  sorting: {
    label: 'Sorting',
    Icon: FolderKanban,
    classes: 'bg-violet-100 text-violet-700 border-violet-200',
  },
  sequence: {
    label: 'Sequence',
    Icon: ListOrdered,
    classes: 'bg-sky-100 text-sky-700 border-sky-200',
  },
  word_cards: {
    label: 'Word Cards',
    Icon: Layers,
    classes: 'bg-violet-100 text-violet-700 border-violet-200',
  },
  content_block: {
    label: 'Reading / Video',
    Icon: Clapperboard,
    classes: 'bg-slate-100 text-slate-600 border-slate-200',
  },
}

/** MECHANIC_META, with Content Block shown as Reading or Video when known. */
function mechanicMeta(mechanicId: string, displayType?: ContentDisplayType | null) {
  const meta = MECHANIC_META[mechanicId]
  if (mechanicId !== CONTENT_BLOCK_ID || !displayType || !meta) return meta
  const { label, Icon } = CONTENT_DISPLAY_META[displayType]
  return { ...meta, label, Icon }
}

// ── Save indicator ────────────────────────────────────────────────────────────

function SaveIndicator({ status, savedAt }: { status: SaveStatus; savedAt: Date | null }) {
  if (status === 'saving') {
    return (
      <span className="flex items-center gap-1.5 text-xs text-slate-400">
        <Loader2 className="w-3 h-3 animate-spin" />
        Saving...
      </span>
    )
  }
  if (status === 'saved' && savedAt) {
    const s = Math.floor((Date.now() - savedAt.getTime()) / 1000)
    const ago = s < 5 ? 'just now' : s < 60 ? `${s}s ago` : `${Math.floor(s / 60)}m ago`
    return (
      <span className="flex items-center gap-1 text-xs text-emerald-500 font-medium">
        <Check className="w-3.5 h-3.5" />
        Saved {ago}
      </span>
    )
  }
  if (status === 'error') {
    return (
      <span className="flex items-center gap-1 text-xs text-red-500">
        <AlertCircle className="w-3.5 h-3.5" />
        Save failed
      </span>
    )
  }
  return null
}

// ── Add Activity Modal ────────────────────────────────────────────────────────

interface AddModalProps {
  lessonId: string
  initialSets: ContentSetOption[]
  // Lesson Board can only appear once per lesson — the floating board
  // feature (session-host-view.tsx) always loads whichever single
  // lesson_board activity exists in the lesson, with no way to pick between
  // several if there were more than one.
  hasLessonBoard: boolean
  onAdd: (data: {
    content_set_id: string
    mechanic_id: string
    mode: 'individual' | 'shared' | 'vote'
    config: Record<string, unknown>
    content_set_title: string
    content_set_item_count: number
  }, displayType?: ContentDisplayType | null) => Promise<void>
  onClose: () => void
}

function AddActivityModal({ lessonId, initialSets, hasLessonBoard, onAdd, onClose }: AddModalProps) {
  const [search, setSearch] = useState('')
  const [displayedSets, setDisplayedSets] = useState<ContentSetOption[]>(initialSets)
  const [searching, setSearching] = useState(false)
  const [selectedSet, setSelectedSet] = useState<ContentSetOption | null>(null)
  const [adding, setAdding] = useState(false)
  const indOnly = selectedSet ? INDIVIDUAL_ONLY.has(selectedSet.mechanic_id) : true
  const sharedOnly = selectedSet ? SHARED_ONLY.has(selectedSet.mechanic_id) : false

  // Debounced server search
  useEffect(() => {
    const q = search.trim()
    if (!q) {
      setDisplayedSets(initialSets)
      return
    }
    setSearching(true)
    const timer = setTimeout(async () => {
      try {
        const results = await searchContentSets(q)
        setDisplayedSets(results)
      } finally {
        setSearching(false)
      }
    }, 300)
    return () => clearTimeout(timer)
  }, [search, initialSets])

  // Mode isn't asked here — mechanics that support only one mode get it
  // automatically, word_bank defaults to shared, everything else defaults to
  // individual. It can be changed later from the activity's Settings panel.
  const effectiveMode: 'individual' | 'shared' =
    sharedOnly ? 'shared' :
    indOnly ? 'individual' :
    selectedSet?.mechanic_id === 'word_bank' ? 'shared' : 'individual'

  async function handleAdd() {
    if (!selectedSet) return
    setAdding(true)
    try {
      await onAdd({
        content_set_id: selectedSet.id,
        mechanic_id: selectedSet.mechanic_id,
        mode: effectiveMode,
        config: {},
        content_set_title: selectedSet.title,
        content_set_item_count: selectedSet.item_count,
      }, selectedSet.display_type)
      onClose()
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to add activity'
      if (msg === DUPLICATE_LESSON_BOARD_MESSAGE) toast.warning(msg)
      else toast.error(msg)
    } finally {
      setAdding(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 shrink-0">
          <h2 className="font-bold text-slate-800">Add Activity</h2>
          <button
            onClick={onClose}
            className="flex items-center justify-center w-8 h-8 rounded-lg hover:bg-slate-100 text-slate-400 hover:text-slate-700 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-6 py-5">
          <div className="space-y-3">
            {/* Search input */}
            <div className="flex items-center gap-2 bg-slate-50 rounded-xl px-3 py-2 border border-slate-200">
              <Search className="w-4 h-4 text-slate-400 shrink-0" />
              <input
                autoFocus
                type="text"
                value={search}
                onChange={e => setSearch(e.target.value)}
                placeholder="Search activities…"
                className="flex-1 bg-transparent text-sm text-slate-700 outline-none placeholder:text-slate-400"
              />
              {search && (
                <button onClick={() => setSearch('')} className="text-slate-300 hover:text-slate-500">
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {searching ? (
              <div className="py-8 flex items-center justify-center gap-2 text-slate-400 text-sm">
                <Loader2 className="w-4 h-4 animate-spin" />
                Searching…
              </div>
            ) : displayedSets.length === 0 && !search.trim() ? (
              <div className="py-12 text-center">
                <div className="text-5xl mb-3">📭</div>
                <p className="text-slate-600 font-semibold text-sm">No activities yet</p>
                <p className="text-slate-400 text-xs mt-1 mb-4">Create an activity first to add it here</p>
              </div>
            ) : displayedSets.length === 0 ? (
              <p className="text-center text-slate-400 text-sm py-8">No activities match &ldquo;{search}&rdquo;</p>
            ) : (() => {
              return (
                <div className="space-y-1.5">
                  {displayedSets.map((cs) => {
                    const meta = mechanicMeta(cs.mechanic_id, cs.display_type)
                    const Icon = meta?.Icon ?? Gamepad2
                    const isSelected = selectedSet?.id === cs.id
                    const isBlocked = cs.mechanic_id === 'lesson_board' && hasLessonBoard
                    return (
                      <button
                        key={cs.id}
                        type="button"
                        disabled={isBlocked}
                        title={isBlocked ? 'You already have a Lesson Board in this lesson.' : undefined}
                        onClick={() => { if (!isBlocked) setSelectedSet(cs) }}
                        className={`w-full text-left flex items-center gap-3 p-3.5 rounded-xl border-2 transition-all ${
                          isBlocked ? 'border-slate-100 opacity-50 cursor-not-allowed'
                            : isSelected ? 'border-violet-400 bg-violet-50' : 'border-slate-100 hover:border-violet-200 hover:bg-slate-50'
                        }`}
                      >
                        <div className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${meta ? meta.classes.split(' ')[0] : 'bg-slate-100'}`}>
                          <Icon className="w-4 h-4" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="font-semibold text-slate-800 text-sm truncate">{cs.title}</p>
                          <p className="text-xs text-slate-400 mt-0.5">
                            {meta?.label ?? cs.mechanic_id} · {cs.item_count} {cs.item_count === 1 ? 'card' : 'cards'}
                            {isBlocked && <span className="text-amber-600"> · already in this lesson</span>}
                          </p>
                        </div>
                        {isSelected && <div className="w-5 h-5 rounded-full bg-violet-500 flex items-center justify-center shrink-0"><Check className="w-3 h-3 text-white" /></div>}
                      </button>
                    )
                  })}
                </div>
              )
            })()}
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-slate-100 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onClose}
              className="flex items-center gap-1.5 text-sm text-slate-500 hover:text-slate-700 font-medium transition-colors"
            >
              <ChevronLeft className="w-4 h-4" />
              Cancel
            </button>
            <Link
              href={`/tutor/content-sets/new?lessonId=${lessonId}`}
              onClick={onClose}
              className="flex items-center gap-1.5 text-sm text-violet-600 font-semibold hover:text-violet-700 transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              Create new activity
            </Link>
          </div>

          <button
            type="button"
            onClick={handleAdd}
            disabled={adding || !selectedSet}
            className="flex items-center gap-2 bg-emerald-500 hover:bg-emerald-600 disabled:opacity-40
              disabled:cursor-not-allowed text-white font-semibold px-5 py-2 rounded-xl text-sm transition-colors"
          >
            {adding ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
            Add to lesson
          </button>
        </div>
      </div>
    </div>
  )
}

// ── Sortable Activity Card ────────────────────────────────────────────────────

interface ActivityCardProps {
  activity: ActivityRow
  index: number
  onEdit: (a: ActivityRow) => void
  onDelete: (id: string) => void
  /** The map code field (127), admins only; left out = hidden. */
  mapCode?: React.ReactNode
}

function SortableActivityCard({ activity, index, onEdit, onDelete, mapCode }: ActivityCardProps) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: activity.id,
  })
  const style = { transform: CSS.Transform.toString(transform), transition }
  const mechanic = mechanicMeta(activity.mechanic_id, activity.display_type)
  const ActivityIcon = mechanic?.Icon ?? Gamepad2
  const isLessonBoard = activity.mechanic_id === 'lesson_board'
  const timer = TIMER_SUPPORTED.has(activity.mechanic_id) && typeof activity.config.timerSeconds === 'number'
    ? activity.config.timerSeconds : null
  const hasInstructions = typeof activity.config.instructions === 'string' && activity.config.instructions.length > 0
  const displayMode: 'individual' | 'shared' | 'vote' =
    SHARED_ONLY.has(activity.mechanic_id) ? 'shared' :
    INDIVIDUAL_ONLY.has(activity.mechanic_id) ? 'individual' :
    activity.mode

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={`flex items-center gap-3 rounded-2xl border-2 p-4 group transition-all duration-150 ${
        isDragging
          ? 'bg-white border-violet-300 shadow-xl opacity-60 z-50'
          : isLessonBoard
          ? 'bg-gradient-to-r from-indigo-50 to-white border-indigo-300 shadow-sm hover:border-indigo-400 hover:shadow-md'
          : 'bg-white border-slate-100 hover:border-violet-100 hover:shadow-sm'
      }`}
    >
      {/* Drag handle */}
      <div
        {...attributes}
        {...listeners}
        className="cursor-grab active:cursor-grabbing text-slate-200 hover:text-slate-400 transition-colors shrink-0 touch-none"
      >
        <GripVertical className="w-4 h-4" />
      </div>

      {/* Number badge */}
      <div
        className={`w-7 h-7 rounded-full flex items-center justify-center shrink-0 ${
          isLessonBoard ? 'bg-indigo-600 text-white' : 'bg-violet-100 text-violet-700'
        }`}
      >
        {isLessonBoard ? (
          <Presentation className="w-3.5 h-3.5" />
        ) : (
          <span className="text-xs font-bold">{index + 1}</span>
        )}
      </div>

      {/* Activity info */}
      <div className="flex-1 min-w-0 flex items-center gap-2.5 flex-wrap">
        {isLessonBoard && (
          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wide bg-indigo-600 text-white shrink-0">
            Workspace
          </span>
        )}
        <span
          className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold border shrink-0 ${
            mechanic?.classes ?? 'bg-slate-100 text-slate-600 border-slate-200'
          }`}
        >
          <ActivityIcon className="w-3.5 h-3.5" />
          {mechanic?.label ?? activity.mechanic_id}
        </span>
        <span className="text-slate-200 text-sm shrink-0">›</span>
        <span className="text-sm font-semibold text-slate-700 truncate min-w-0">
          {activity.content_set_title}
        </span>
        <span className="text-xs text-slate-300 shrink-0">
          {activity.content_set_item_count} cards
        </span>
        {mapCode}
      </div>

      {/* Right cluster */}
      <div className="flex items-center gap-2 shrink-0">
        {timer !== null && (
          <span className="inline-flex items-center gap-1 text-xs text-slate-400 bg-slate-50 border border-slate-100 px-2 py-0.5 rounded-full font-medium">
            <Timer className="w-3 h-3" />{timer}s
          </span>
        )}
        {hasInstructions && (
          <span className="inline-flex items-center gap-1 text-xs text-violet-500 bg-violet-50 border border-violet-100 px-2 py-0.5 rounded-full font-medium">
            Task
          </span>
        )}
        <span
          className={`inline-flex items-center gap-1 text-xs px-2.5 py-0.5 rounded-full font-semibold border ${
            displayMode === 'individual'
              ? 'bg-emerald-50 text-emerald-600 border-emerald-200'
              : displayMode === 'vote'
              ? 'bg-amber-50 text-amber-600 border-amber-200'
              : 'bg-blue-50 text-blue-600 border-blue-200'
          }`}
        >
          {displayMode === 'individual'
            ? <><User className="w-3 h-3" />Individual</>
            : displayMode === 'vote'
            ? <><BarChart2 className="w-3 h-3" />Vote</>
            : <><Users className="w-3 h-3" />Shared</>}
        </span>
        <button
          type="button"
          onClick={() => onEdit(activity)}
          className="opacity-0 group-hover:opacity-100 flex items-center gap-1.5 px-3 py-1.5 rounded-lg
            border border-slate-200 bg-white hover:border-violet-300 hover:bg-violet-50
            text-slate-500 hover:text-violet-700 text-xs font-semibold transition-all"
        >
          <Pencil className="w-3 h-3" />
          Edit
        </button>
        <button
          type="button"
          onClick={() => onDelete(activity.id)}
          className="opacity-0 group-hover:opacity-100 flex items-center justify-center w-8 h-8 rounded-lg
            hover:bg-red-50 text-slate-300 hover:text-red-500 transition-all"
        >
          <Trash2 className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  )
}

/** The «Lesson words» card as a draggable row of the activity list (115). */
function SortableWordsStep({ children }: { children: (handle: React.ReactNode) => React.ReactNode }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: WORDS_STEP_ID })
  return (
    <div
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={isDragging ? 'opacity-60 relative z-50' : undefined}
    >
      {children(
        <div
          {...attributes}
          {...listeners}
          className="cursor-grab active:cursor-grabbing text-slate-200 hover:text-slate-400 transition-colors shrink-0 touch-none"
          aria-label="Drag to move the lesson words"
        >
          <GripVertical className="w-4 h-4" />
        </div>,
      )}
    </div>
  )
}

// ── Main Editor ───────────────────────────────────────────────────────────────

interface Props {
  lesson: Lesson
  initialActivities: ActivityRow[]
  contentSets: ContentSetOption[]
  /** Coordinator/admin: show the Student test panel. */
  canManageStudentTest?: boolean
  /** `lessons.vocabulary` (111); null = column not there yet → section hidden. */
  vocabulary?: VocabEntry[] | null
  /** `lessons.vocabulary_after` (115); null = column not there yet → setting hidden. */
  vocabularyAfter?: number | null
  /** `lessons.map_codes` (094); null = column or map not available → field hidden. */
  mapCodes?: string[] | null
  mapCodeOptions?: MapCodeOption[]
  /** Activity map codes by set id (127); null = hidden (not admin, before 127, a student test). */
  activityCodes?: Record<string, string> | null
}

export function LessonEditor({ lesson, initialActivities, contentSets, canManageStudentTest = false, mapCodes = null, mapCodeOptions = [], activityCodes = null, vocabulary = null, vocabularyAfter = null }: Props) {
  const router = useRouter()
  const [title, setTitle] = useState(lesson.title)
  const [description, setDescription] = useState(lesson.description ?? '')
  const [tags, setTags] = useState<string[]>(lesson.tags ?? [])
  const [tagInput, setTagInput] = useState('')
  const [visibility, setVisibility] = useState<Visibility>(lesson.visibility)
  const [pubSlug, setPubSlug] = useState(lesson.slug ? generateSlug(lesson.slug) : generateSlug(lesson.title))
  const slugEditedRef = useRef(Boolean(lesson.slug))
  const [pubLevel, setPubLevel] = useState(lesson.level ?? '')
  const [savingPub, setSavingPub] = useState(false)
  const [savedAsPublic, setSavedAsPublic] = useState(lesson.visibility === 'public')
  const [activities, setActivities] = useState(initialActivities)
  const [actCodes, setActCodes] = useState<Record<string, string> | null>(activityCodes)
  const [wordsAfter, setWordsAfter] = useState<number | null>(vocabularyAfter)
  // Kept here so the card keeps its words and open state when it moves.
  const [words, setWords] = useState<VocabEntry[]>(vocabulary ?? [])
  const [wordsOpen, setWordsOpen] = useState(false)
  const [saveStatus, setSaveStatus] = useState<SaveStatus>('idle')
  const [savedAt, setSavedAt] = useState<Date | null>(null)
  const [editingTitle, setEditingTitle] = useState(false)
  const [showAddModal, setShowAddModal] = useState(false)
  const [isLaunching, launchTransition] = useTransition()
  const [copyDone, setCopyDone] = useState(false)
  const [isSharing, shareTransition] = useTransition()
  const [isCreatingBoard, createBoardTransition] = useTransition()
  const hasLessonBoard = activities.some(a => a.mechanic_id === 'lesson_board')

  useEffect(() => {
    if (slugEditedRef.current) return
    setPubSlug(generateSlug(title))
  }, [title])

  function handleSlugChange(value: string) {
    slugEditedRef.current = true
    setPubSlug(generateSlug(value))
  }

  function handleCreateLessonBoard() {
    createBoardTransition(async () => {
      const result = await createLessonBoard(lesson.id)
      if (result.error || !result.contentSetId) {
        toast.error(result.error ?? 'Failed to create Lesson Board')
        return
      }
      router.push(`/tutor/content-sets/${result.contentSetId}/edit?returnToLesson=${lesson.id}`)
    })
  }

  const shareUrl = typeof window !== 'undefined'
    ? `${window.location.origin}/lessons/share/${lesson.share_token}`
    : `https://www.edugine.app/lessons/share/${lesson.share_token}`

  const publicUrl = typeof window !== 'undefined'
    ? `${window.location.origin}/lessons/${pubSlug}`
    : `https://www.edugine.app/lessons/${pubSlug}`

  function handleVisibilityClick(v: Visibility) {
    if (v === 'public') {
      setVisibility('public')
      return
    }
    const prev = visibility
    setVisibility(v)
    updateLessonVisibility(lesson.id, v)
      .then((res) => { if (res?.error) { toast.error(res.error); setVisibility(prev) } })
      .catch(() => { toast.error('Failed to update visibility'); setVisibility(prev) })
  }

  async function handlePublish() {
    if (!description.trim()) {
      toast.error('A description is required before publishing')
      return
    }
    if (!pubLevel) {
      toast.error('Please select a level')
      return
    }
    if (!pubSlug) {
      toast.error('Cannot generate a URL from this title — add more words or use Latin characters')
      return
    }
    setSavingPub(true)
    try {
      const result = await updateLessonVisibility(lesson.id, 'public', {
        slug: pubSlug,
        level: pubLevel,
        description: description.trim(),
      })
      if (result.error) {
        toast.error(result.error)
      } else {
        setSavedAsPublic(true)
        toast.success(savedAsPublic ? 'Public lesson updated!' : 'Lesson published!')
      }
    } catch {
      toast.error('Failed to publish lesson')
    } finally {
      setSavingPub(false)
    }
  }

  function handleCopyLink() {
    navigator.clipboard.writeText(shareUrl).then(() => {
      trackShareLinkCopied('lesson_public', lesson.id).catch(() => {})
      setCopyDone(true)
      setTimeout(() => setCopyDone(false), 2000)
    })
  }

  function handleShare() {
    shareTransition(async () => {
      const result = await getOrCreateShareToken(lesson.id)
      if ('error' in result) {
        toast.error(result.error)
        return
      }
      const url = `${window.location.origin}/lessons/share/${result.token}`
      await navigator.clipboard.writeText(url)
      toast.success('Link copied to clipboard')
      trackShareLinkCopied('lesson', lesson.id).catch(() => {})
    })
  }

  const metaTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  )

  // ── Auto-save ──────────────────────────────────────────────────────────────

  const markSaved = useCallback(() => {
    setSaveStatus('saved')
    setSavedAt(new Date())
  }, [])

  function flushMeta(newTitle: string, newDesc: string) {
    if (metaTimer.current) clearTimeout(metaTimer.current)
    setSaveStatus('saving')
    metaTimer.current = setTimeout(async () => {
      try {
        await updateLesson(lesson.id, {
          title: newTitle.trim() || lesson.title,
          description: newDesc.trim() || undefined,
        })
        markSaved()
      } catch {
        setSaveStatus('error')
      }
    }, 1500)
  }

  function handleTitleChange(val: string) {
    setTitle(val)
    flushMeta(val, description)
  }

  function handleDescriptionChange(val: string) {
    setDescription(val)
    flushMeta(title, val)
  }

  // ── Tags ───────────────────────────────────────────────────────────────────

  function persistTags(next: string[]) {
    setSaveStatus('saving')
    updateLesson(lesson.id, { tags: next })
      .then(markSaved)
      .catch(() => setSaveStatus('error'))
  }

  function addTag() {
    const added = splitTag(tagInput).filter(t => !tags.includes(t))
    setTagInput('')
    if (added.length === 0) return
    if (tags.length >= MAX_TAGS) {
      toast.error(`Up to ${MAX_TAGS} tags allowed`)
      return
    }
    const next = normalizeTags([...tags, ...added])
    setTags(next)
    persistTags(next)
  }

  function removeTag(tag: string) {
    const next = tags.filter((t) => t !== tag)
    setTags(next)
    persistTags(next)
  }

  function handleTagKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'Enter' || e.key === ',') {
      e.preventDefault()
      addTag()
    } else if (e.key === 'Backspace' && tagInput === '' && tags.length > 0) {
      removeTag(tags[tags.length - 1])
    }
  }

  // ── DnD reorder ────────────────────────────────────────────────────────────

  function saveWordsAfter(value: number) {
    setWordsAfter(value)
    setSaveStatus('saving')
    updateLessonVocabularyAfter(lesson.id, value)
      .then(res => {
        if (res.ok) markSaved()
        else { setSaveStatus('error'); toast.error('Could not save where the words appear') }
      })
      .catch(() => { setSaveStatus('error'); toast.error('Could not save where the words appear') })
  }

  const wordsSlot = vocabulary ? wordsStepSlot(wordsAfter, activities.length) : null
  const listIds: string[] = activities.map(a => a.id)
  if (wordsSlot !== null) listIds.splice(wordsSlot, 0, WORDS_STEP_ID)

  function wordsCard(handle?: React.ReactNode) {
    return (
      <LessonVocabulary
        lessonId={lesson.id}
        initial={words}
        onWordsSaved={setWords}
        open={wordsOpen}
        onOpenChange={setWordsOpen}
        after={wordsAfter}
        onAfterChange={saveWordsAfter}
        activityTitles={activities.map(a => a.content_set_title)}
        dragHandle={handle}
        onSaving={() => setSaveStatus('saving')}
        onSaved={markSaved}
        onError={() => setSaveStatus('error')}
      />
    )
  }

  async function handleDragEnd(event: DragEndEvent) {
    const { active, over } = event
    if (!over || active.id === over.id) return

    if (wordsSlot !== null) {
      // The list holds the «Lesson words» card too: work out both orders.
      const moved = arrayMove(listIds, listIds.indexOf(String(active.id)), listIds.indexOf(String(over.id)))
      const { activityIds, after } = readWordsStepOrder(moved)
      if (activityIds.some((id, i) => id !== activities[i].id)) {
        const byId = new Map(activities.map(a => [a.id as string, a]))
        setActivities(activityIds.map(id => byId.get(id)!))
        reorderActivities(lesson.id, activityIds)
      }
      if (after !== null && after !== wordsSlot) saveWordsAfter(after)
      return
    }

    setActivities((prev) => {
      const oldIdx = prev.findIndex((a) => a.id === active.id)
      const newIdx = prev.findIndex((a) => a.id === over.id)
      const next = arrayMove(prev, oldIdx, newIdx)
      reorderActivities(lesson.id, next.map((a) => a.id))
      return next
    })
  }

  // ── Add ────────────────────────────────────────────────────────────────────

  async function handleAddActivity(data: {
    content_set_id: string
    mechanic_id: string
    mode: 'individual' | 'shared' | 'vote'
    config: Record<string, unknown>
    content_set_title: string
    content_set_item_count: number
  }, displayType?: ContentDisplayType | null) {
    const created = await addActivity(lesson.id, data)
    if (created.error || !created.id) throw new Error(created.error ?? 'Failed to add activity')
    const newId = created.id
    const position = activities.length
    setActivities((prev) => [
      ...prev,
      {
        id: newId,
        content_set_id: data.content_set_id,
        mechanic_id: data.mechanic_id,
        mode: data.mode,
        position,
        config: data.config,
        content_set_title: data.content_set_title,
        content_set_item_count: data.content_set_item_count,
        display_type: displayType ?? null,
      },
    ])
    toast.success('Activity added!')
  }

  // ── Edit ───────────────────────────────────────────────────────────────────

  // Editing an activity is almost always about its content, not its mode/
  // timer settings — go straight to the content editor; Settings lives there
  // now too, as a collapsed section.
  function handleActivityEditClick(activity: ActivityRow) {
    router.push(`/tutor/content-sets/${activity.content_set_id}/edit?returnToLesson=${lesson.id}&activityId=${activity.id}`)
  }

  // ── Delete ─────────────────────────────────────────────────────────────────

  async function handleDeleteActivity(id: string) {
    if (!window.confirm('Remove this activity from the lesson?')) return
    setActivities((prev) => prev.filter((a) => a.id !== id))
    try {
      await deleteActivity(id, lesson.id)
      router.refresh()
    } catch {
      toast.error('Failed to delete activity')
      router.refresh()
    }
  }

  return (
    <div className="min-h-screen bg-slate-50 pb-20">

      {/* ── Sticky header ─────────────────────────────────────────────────── */}
      <div className="bg-white border-b border-slate-200 px-6 py-3 sticky top-14 md:top-0 z-20">
        <div className="max-w-3xl mx-auto flex items-center gap-4">
          <Link
            href="/tutor/lessons"
            className="flex items-center gap-1.5 text-sm text-slate-400 hover:text-slate-700 active:text-slate-900 font-medium transition-all duration-150 shrink-0"
          >
            <ArrowLeft className="w-4 h-4" />
            My Lessons
          </Link>

          <div className="w-px h-5 bg-slate-200 shrink-0" />

          {/* Inline editable title */}
          <div className="flex-1 min-w-0">
            {editingTitle ? (
              <input
                autoFocus
                value={title}
                onChange={(e) => handleTitleChange(e.target.value)}
                onBlur={() => setEditingTitle(false)}
                onKeyDown={(e) => { if (e.key === 'Enter') setEditingTitle(false) }}
                maxLength={100}
                className="w-full text-lg font-extrabold text-slate-800 bg-transparent
                  border-b-2 border-violet-400 outline-none leading-tight"
              />
            ) : (
              <button
                onClick={() => setEditingTitle(true)}
                title="Click to edit title"
                className="block w-full text-left text-lg font-extrabold text-slate-800
                  hover:text-violet-700 transition-colors truncate leading-tight"
              >
                {title}
              </button>
            )}
          </div>

          {/* Right cluster */}
          <div className="flex items-center gap-3 shrink-0">
            <SaveIndicator status={saveStatus} savedAt={savedAt} />
            <span className="text-xs text-slate-400 hidden sm:block">
              {activities.length} {activities.length === 1 ? 'activity' : 'activities'}
            </span>
            <button
              type="button"
              onClick={handleShare}
              disabled={isSharing}
              title="Copy a private share link — works without changing visibility"
              className="flex items-center gap-2 border border-slate-300 bg-white text-slate-700
                hover:border-slate-400 hover:bg-slate-100 hover:shadow-sm
                active:bg-slate-200 active:scale-95 disabled:opacity-50
                font-semibold px-4 py-2 rounded-xl text-sm transition-all duration-150"
            >
              {isSharing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Copy className="w-4 h-4" />}
              Share
            </button>
            <button
              type="button"
              onClick={() => router.push('/tutor/lessons')}
              className="flex items-center gap-2 border border-slate-300 bg-white text-slate-700
                hover:border-slate-400 hover:bg-slate-100 hover:shadow-sm
                active:bg-slate-200 active:scale-95
                font-semibold px-4 py-2 rounded-xl text-sm transition-all duration-150"
            >
              <Check className="w-4 h-4" />
              Done
            </button>

            <button
              disabled={activities.length === 0 || isLaunching}
              title={activities.length === 0 ? 'Add at least one activity first' : 'Start a live lesson'}
              onClick={() => {
                launchTransition(async () => {
                  try {
                    await createLessonSession(lesson.id)
                  } catch (e) {
                    if (isRedirectError(e)) return
                    toast.error('Failed to start lesson session')
                  }
                })
              }}
              className="flex items-center gap-2 bg-emerald-500 hover:bg-emerald-600
                active:bg-emerald-700 active:scale-[0.98]
                disabled:opacity-40 disabled:cursor-not-allowed
                text-white font-semibold px-4 py-2 rounded-xl text-sm transition-all duration-150"
            >
              {isLaunching ? <><Loader2 className="w-4 h-4 animate-spin" />Starting...</> : <><Rocket className="w-4 h-4" />Start Lesson</>}
            </button>
          </div>
        </div>
      </div>

      {/* ── Body ──────────────────────────────────────────────────────────── */}
      <div className="max-w-3xl mx-auto px-6 pt-8">

        {/* Inline description */}
        <textarea
          value={description}
          onChange={(e) => handleDescriptionChange(e.target.value)}
          placeholder="Add a lesson description... (optional)"
          maxLength={LESSON_DESCRIPTION_MAX}
          rows={3}
          className="w-full field-sizing-content min-h-[4.5rem] text-slate-500 bg-transparent border-0 border-b border-slate-200
            focus:border-violet-400 outline-none resize-none py-1 text-sm transition-colors
            placeholder:text-slate-300"
        />
        <p className={`mb-8 mt-1 text-right text-xs tabular-nums ${description.length >= LESSON_DESCRIPTION_MAX ? 'text-red-500' : 'text-slate-300'}`}>
          {description.length}/{LESSON_DESCRIPTION_MAX}
        </p>

        <div className="mb-8">
          <ImageUploadField
            label="Cover image"
            initialUrl={lesson.cover_image_url}
            onSave={(url) => updateLessonCover(lesson.id, url)}
          />
        </div>

        {/* Tags */}
        <div className="mb-8 p-4 rounded-2xl border border-slate-100 bg-white space-y-3">
          <p className="text-xs font-semibold text-slate-400 uppercase tracking-wide">Tags</p>
          <div className="flex flex-wrap items-center gap-2">
            {tags.map((tag) => (
              <span
                key={tag}
                className="inline-flex items-center gap-1 pl-2.5 pr-1.5 py-1 rounded-full text-xs font-semibold
                  bg-violet-50 text-violet-700 border border-violet-200"
              >
                {tag}
                <button
                  type="button"
                  onClick={() => removeTag(tag)}
                  className="rounded-full hover:bg-violet-100 p-0.5 transition-colors"
                >
                  <X className="w-3 h-3" />
                </button>
              </span>
            ))}
            <input
              value={tagInput}
              onChange={(e) => setTagInput(e.target.value)}
              onKeyDown={handleTagKeyDown}
              onBlur={addTag}
              placeholder={tags.length === 0 ? 'Add tags… (press Enter)' : 'Add another…'}
              className="flex-1 min-w-[120px] bg-transparent text-sm text-slate-700 outline-none
                placeholder:text-slate-300 py-1"
            />
          </div>
        </div>

        {mapCodes && (
          <LessonMapCodes
            lessonId={lesson.id}
            initial={mapCodes}
            options={mapCodeOptions}
            onSaving={() => setSaveStatus('saving')}
            onSaved={markSaved}
            onError={() => setSaveStatus('error')}
          />
        )}

        {/* Visibility selector */}
        <div className="mb-8 p-4 rounded-2xl border border-slate-100 bg-white space-y-3">
          <p className="text-xs font-semibold text-slate-400 uppercase tracking-wide">Visibility</p>
          <div className="flex gap-2 flex-wrap">
            {/* Private */}
            <button
              type="button"
              onClick={() => handleVisibilityClick('private')}
              className={`flex items-center gap-2.5 px-4 py-2.5 rounded-xl border-2 text-sm font-semibold transition-all
                ${visibility === 'private'
                  ? 'border-slate-300 bg-slate-50 text-slate-700'
                  : 'border-slate-100 text-slate-400 hover:border-slate-200 bg-white'}`}
            >
              <Lock className="w-3.5 h-3.5 shrink-0" />
              <span>Private</span>
              {visibility !== 'private' && <span className="text-xs font-normal text-slate-400 hidden sm:inline">Only you</span>}
            </button>

            {/* Unlisted */}
            <button
              type="button"
              onClick={() => handleVisibilityClick('unlisted')}
              className={`flex items-center gap-2.5 px-4 py-2.5 rounded-xl border-2 text-sm font-semibold transition-all
                ${visibility === 'unlisted'
                  ? 'border-violet-400 bg-violet-50 text-violet-700'
                  : 'border-slate-100 text-slate-400 hover:border-slate-200 bg-white'}`}
            >
              <Link2 className="w-3.5 h-3.5 shrink-0" />
              <span>Unlisted</span>
              {visibility !== 'unlisted' && <span className="text-xs font-normal text-slate-400 hidden sm:inline">Anyone with link</span>}
            </button>

            {/* Public — two visual states: pending (dashed) vs saved (solid) */}
            <button
              type="button"
              onClick={() => handleVisibilityClick('public')}
              className={`flex items-center gap-2.5 px-4 py-2.5 rounded-xl border-2 text-sm font-semibold transition-all
                ${visibility !== 'public'
                  ? 'border-slate-100 text-slate-400 hover:border-slate-200 bg-white'
                  : savedAsPublic
                    ? 'border-sky-500 bg-sky-500 text-white'
                    : 'border-sky-400 border-dashed bg-sky-50 text-sky-600'}`}
            >
              <Globe className="w-3.5 h-3.5 shrink-0" />
              <span>Public</span>
              {visibility !== 'public' && <span className="text-xs font-normal text-slate-400 hidden sm:inline">Listed publicly</span>}
              {visibility === 'public' && savedAsPublic && <Check className="w-3.5 h-3.5 shrink-0" />}
            </button>
          </div>

          {/* Helper text: public selected but not yet saved */}
          {visibility === 'public' && !savedAsPublic && (
            <p className="text-xs text-sky-600 font-medium">
              Fill in description and level below to publish
            </p>
          )}

          {/* Unlisted: share link */}
          {visibility === 'unlisted' && lesson.share_token && (
            <div className="flex items-center gap-2 mt-1">
              <div className="flex-1 min-w-0 bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-500 truncate font-mono">
                {shareUrl}
              </div>
              <button
                type="button"
                onClick={handleCopyLink}
                className="flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-600 transition-all shrink-0"
              >
                {copyDone ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                {copyDone ? 'Copied!' : 'Copy'}
              </button>
            </div>
          )}

          {/* Public: meta form */}
          {visibility === 'public' && (
            <div className="mt-1 pt-3 border-t border-slate-100 space-y-4">

              {/* Not-yet-published notice */}
              {!savedAsPublic && (
                <div className="flex items-start gap-2 px-3 py-2.5 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-700 font-medium">
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-px" />
                  <span>Not published yet. Fill in the fields below and click <strong>Save as Public</strong>.</span>
                </div>
              )}

              {/* Description */}
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-600 block">
                  Description <span className="text-red-400">*</span>
                  <span className="text-slate-400 font-normal ml-1">shown on the public page</span>
                </label>
                <textarea
                  value={description}
                  onChange={(e) => handleDescriptionChange(e.target.value)}
                  placeholder="What will students practise in this lesson?"
                  maxLength={LESSON_DESCRIPTION_MAX}
                  rows={4}
                  className="w-full field-sizing-content min-h-[6rem] rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm
                    focus:outline-none focus:ring-2 focus:ring-sky-300 focus:border-sky-400
                    resize-none transition-colors placeholder:text-slate-300"
                />
                <p className={`text-right text-xs tabular-nums ${description.length >= LESSON_DESCRIPTION_MAX ? 'text-red-500' : 'text-slate-400'}`}>
                  {description.length}/{LESSON_DESCRIPTION_MAX}
                </p>
              </div>

              {/* Level */}
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-600 block">
                  Level <span className="text-red-400">*</span>
                </label>
                <select
                  value={pubLevel}
                  onChange={(e) => setPubLevel(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm
                    focus:outline-none focus:ring-2 focus:ring-sky-300 focus:border-sky-400 transition-colors
                    text-slate-700"
                >
                  <option value="">Select level…</option>
                  {['A1', 'A2', 'B1', 'B2', 'C1', 'C2'].map((l) => (
                    <option key={l} value={l}>{l}</option>
                  ))}
                </select>
              </div>

              {/* Slug — auto-generated from title, editable */}
              <div className="space-y-1.5">
                <p className="text-xs font-semibold text-slate-600">Public URL</p>
                <div className="flex items-center rounded-lg border border-slate-200 bg-slate-50 px-3 py-2
                  focus-within:ring-2 focus-within:ring-sky-300 focus-within:border-sky-400 transition-colors">
                  <span className="text-xs font-mono text-slate-400 whitespace-nowrap">edugine.app/lessons/</span>
                  <input
                    type="text"
                    value={pubSlug}
                    onChange={(e) => handleSlugChange(e.target.value)}
                    placeholder="generated-from-title"
                    className="min-w-0 flex-1 bg-transparent text-xs font-mono text-slate-700
                      focus:outline-none placeholder:text-slate-300 placeholder:italic"
                  />
                </div>
              </div>

              {/* Save button */}
              <div className="flex items-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={handlePublish}
                  disabled={savingPub || !pubLevel || !description.trim()}
                  className="flex items-center gap-2 bg-sky-500 hover:bg-sky-600 disabled:opacity-40
                    disabled:cursor-not-allowed text-white font-semibold px-4 py-2 rounded-xl text-sm transition-colors"
                >
                  {savingPub ? <Loader2 className="w-4 h-4 animate-spin" /> : <Globe className="w-4 h-4" />}
                  {savedAsPublic ? 'Save changes' : 'Save as Public'}
                </button>

                {savedAsPublic && pubSlug && (
                  <a
                    href={publicUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-1.5 text-xs text-sky-600 hover:text-sky-700 font-medium transition-colors"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    View public page
                  </a>
                )}
              </div>
            </div>
          )}
        </div>

        {canManageStudentTest && (
          <StudentTestPanel
            lessonId={lesson.id}
            initialEnabled={Boolean(lesson.self_serve)}
            initialSlug={lesson.slug ?? generateSlug(lesson.title)}
            isPublic={savedAsPublic}
            publicSlug={savedAsPublic ? pubSlug : null}
            mechanicIds={activities.map(a => a.mechanic_id)}
            mechanicName={id => MECHANIC_META[id]?.label ?? id}
          />
        )}

        {/* Lesson words not in the flow (0, or too few activities): above the list */}
        {vocabulary && wordsSlot === null && (
          <div className="mb-3">{wordsCard()}</div>
        )}

        {/* Activity list (with the Lesson words card where the live lesson shows them) */}
        <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
          <SortableContext items={listIds} strategy={verticalListSortingStrategy}>
            <div className="space-y-1" data-tour="activity-list">
              {listIds.map((id, pos) => {
                const arrow = pos < listIds.length - 1 && (
                  <div className="flex justify-center py-1 text-slate-300 select-none text-base">↓</div>
                )
                if (id === WORDS_STEP_ID) {
                  return (
                    <div key={id}>
                      <SortableWordsStep>{handle => wordsCard(handle)}</SortableWordsStep>
                      {arrow}
                    </div>
                  )
                }
                const index = activities.findIndex(a => a.id === id)
                return (
                  <div key={id}>
                    <SortableActivityCard
                      activity={activities[index]}
                      index={index}
                      onEdit={handleActivityEditClick}
                      onDelete={handleDeleteActivity}
                      mapCode={actCodes && canCarryMapCode(activities[index].mechanic_id) ? (
                        <ActivityMapCode
                          lessonId={lesson.id}
                          setId={activities[index].content_set_id}
                          code={actCodes[activities[index].content_set_id] ?? null}
                          options={mapCodeOptions}
                          onChange={(c) => setActCodes((prev) => {
                            if (!prev) return prev
                            const next = { ...prev }
                            if (c) next[activities[index].content_set_id] = c
                            else delete next[activities[index].content_set_id]
                            return next
                          })}
                        />
                      ) : undefined}
                    />
                    {arrow}
                  </div>
                )
              })}
            </div>
          </SortableContext>
        </DndContext>

        {/* Empty state */}
        {activities.length === 0 && (
          <div className="flex flex-col items-center justify-center py-16 text-center">
            <div className="mb-4 text-slate-300"><ClipboardList className="w-16 h-16" /></div>
            <h3 className="text-lg font-bold text-slate-700 mb-1">No activities yet</h3>
            <p className="text-slate-400 text-sm mb-1">
              Add activities to build your lesson sequence
            </p>
          </div>
        )}

        {/* Add activity buttons */}
        <div className="mt-4 flex flex-col sm:flex-row gap-3">
          <button
            type="button"
            onClick={() => setShowAddModal(true)}
            className="flex-1 flex items-center justify-center gap-2 py-4 rounded-2xl
              border-2 border-dashed border-slate-200 hover:border-violet-300 hover:bg-violet-50/50
              text-slate-400 hover:text-violet-500 font-medium text-sm transition-all"
          >
            <Plus className="w-4 h-4" />
            Add activity
          </button>
          <button
            type="button"
            disabled={hasLessonBoard || isCreatingBoard}
            title={hasLessonBoard ? 'This lesson already has a Lesson Board' : 'Create a Lesson Board for this lesson'}
            onClick={handleCreateLessonBoard}
            className="flex-1 flex items-center justify-center gap-2 py-4 rounded-2xl
              border-2 border-indigo-200 bg-indigo-50 hover:border-indigo-400 hover:bg-indigo-100
              text-indigo-600 hover:text-indigo-700 font-semibold text-sm transition-all
              disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:border-indigo-200 disabled:hover:bg-indigo-50"
          >
            {isCreatingBoard ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
            {isCreatingBoard ? 'Creating...' : 'Lesson Board'}
          </button>
        </div>
      </div>

      {/* ── Modals ─────────────────────────────────────────────────────────── */}
      {showAddModal && (
        <AddActivityModal
          lessonId={lesson.id}
          initialSets={contentSets}
          hasLessonBoard={hasLessonBoard}
          onAdd={handleAddActivity}
          onClose={() => setShowAddModal(false)}
        />
      )}

    </div>
  )
}
