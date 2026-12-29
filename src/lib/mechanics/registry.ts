import type { MechanicDefinition, MechanicId } from './types'
import { swipeBattleDefinition } from './swipe-battle'
import { storyBuilderDefinition } from './story-builder'
import { speedMatchDefinition } from './speed-match'
import { talkTimeDefinition } from './talk-time'
import { contentBlockDefinition } from './content-block'
import { trueFalseDefinition } from './true-false'
import { multipleChoiceDefinition } from './multiple-choice'
import { fillTheGapDefinition } from './fill-the-gap'
import { wordBankDefinition } from './word-bank'
import { speedDebateDefinition } from './speed-debate'
import { roleplayQuestDefinition } from './roleplay-quest'
import { speakingChallengeDefinition } from './speaking-challenge'
import { wordChoiceDefinition } from './word-choice'
import { correctTheMistakeDefinition } from './correct-the-mistake'
import { debateRouletteDefinition } from './debate-roulette'
import { hiddenRoleDefinition } from './hidden-role'
import { missionBriefingDefinition } from './mission-briefing'
import { dramaEventDefinition } from './drama-event'
import { tabooDefinition } from './taboo'
import { elevatorPitchDefinition } from './elevator-pitch'
import { jigsawReadingDefinition } from './jigsaw-reading'
import { predictVerifyDefinition } from './predict-verify'
import { caseStudyDefinition } from './case-study'
import { lessonBoardDefinition } from './lesson-board'
import { sortingDefinition } from './sorting'
import { sequenceDefinition } from './sequence'
import { wordCardsDefinition } from './word-cards'
import { sentenceBuilderDefinition } from './sentence-builder'
import { listenTypeDefinition } from './listen-type'
import { translateItDefinition } from './translate-it'
import { labelItDefinition } from './label-it'
import { completeChatDefinition } from './complete-chat'
import { dialoguePathDefinition } from './dialogue-path'
import { oddOneOutDefinition } from './odd-one-out'
import { wordFormationDefinition } from './word-formation'
import { rephraseDefinition } from './rephrase'
import { listenQuizDefinition } from './listen-quiz'
import { listenChooseDefinition } from './listen-choose'
import { listenMatchDefinition } from './listen-match'
import { useTheWordDefinition } from './use-the-word'
import { findTheMistakeDefinition } from './find-the-mistake'

// Central registry — add new mechanics here as they are implemented.
export const MECHANICS: Record<MechanicId, MechanicDefinition> = {
  swipe_battle: swipeBattleDefinition as MechanicDefinition,
  story_builder: storyBuilderDefinition as MechanicDefinition,
  speed_match: speedMatchDefinition as MechanicDefinition,
  talk_time: talkTimeDefinition as MechanicDefinition,
  content_block: contentBlockDefinition as MechanicDefinition,
  true_false: trueFalseDefinition as MechanicDefinition,
  multiple_choice: multipleChoiceDefinition as MechanicDefinition,
  fill_the_gap: fillTheGapDefinition as MechanicDefinition,
  word_bank: wordBankDefinition as MechanicDefinition,
  speed_debate: speedDebateDefinition as MechanicDefinition,
  roleplay_quest: roleplayQuestDefinition as MechanicDefinition,
  speaking_challenge: speakingChallengeDefinition as MechanicDefinition,
  word_choice: wordChoiceDefinition as MechanicDefinition,
  correct_the_mistake: correctTheMistakeDefinition as MechanicDefinition,
  debate_roulette: debateRouletteDefinition as MechanicDefinition,
  hidden_role:        hiddenRoleDefinition        as MechanicDefinition,
  mission_briefing:   missionBriefingDefinition   as MechanicDefinition,
  drama_event:        dramaEventDefinition        as MechanicDefinition,
  taboo:              tabooDefinition             as MechanicDefinition,
  elevator_pitch:     elevatorPitchDefinition     as MechanicDefinition,
  jigsaw_reading:     jigsawReadingDefinition     as MechanicDefinition,
  predict_verify:     predictVerifyDefinition     as MechanicDefinition,
  case_study:         caseStudyDefinition         as MechanicDefinition,
  lesson_board:       lessonBoardDefinition       as MechanicDefinition,
  sorting:            sortingDefinition           as MechanicDefinition,
  sequence:           sequenceDefinition          as MechanicDefinition,
  word_cards:         wordCardsDefinition         as MechanicDefinition,
  sentence_builder:   sentenceBuilderDefinition   as MechanicDefinition,
  listen_type:        listenTypeDefinition        as MechanicDefinition,
  translate_it:       translateItDefinition       as MechanicDefinition,
  label_it:           labelItDefinition           as MechanicDefinition,
  complete_chat:      completeChatDefinition      as MechanicDefinition,
  dialogue_path:      dialoguePathDefinition      as MechanicDefinition,
  odd_one_out: oddOneOutDefinition as MechanicDefinition,
  word_formation: wordFormationDefinition as MechanicDefinition,
  rephrase: rephraseDefinition as MechanicDefinition,
  listen_quiz:        listenQuizDefinition        as MechanicDefinition,
  listen_choose:      listenChooseDefinition      as MechanicDefinition,
  listen_match:       listenMatchDefinition       as MechanicDefinition,
  use_the_word:       useTheWordDefinition        as MechanicDefinition,
  find_the_mistake:   findTheMistakeDefinition    as MechanicDefinition,
}

export function getMechanic(id: MechanicId): MechanicDefinition {
  const mechanic = MECHANICS[id]
  if (!mechanic) throw new Error(`Unknown mechanic: "${id}"`)
  return mechanic
}
