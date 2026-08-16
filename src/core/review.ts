import type { Answer, Progress, Stage } from '@shared/types'
import { createInitialProgress } from '@shared/types'
import { addBusinessDays, isBusinessDate } from './date'
import { TARGET_STAGE_INTERVALS } from './constants'

const KNOWN_INTERVALS: Record<0 | 1 | 2 | 3, number> = {
  0: 1,
  1: 1,
  2: 4,
  3: 14
}

export function answerProgress(current: Progress | undefined, answer: Answer, today: string): Progress {
  if (!isBusinessDate(today)) throw new Error('回答日期无效')
  if (answer !== 'known' && answer !== 'unknown') throw new Error('回答类型无效')

  const progress = current ? { ...current } : createInitialProgress()
  if (progress.stage === 5) throw new Error('已掌握题目不能直接回答')

  const firstLearnedOn = progress.firstLearnedOn ?? today
  if (answer === 'unknown') {
    return {
      ...progress,
      firstLearnedOn,
      nextReviewOn: addBusinessDays(today, 1),
      lastAnsweredOn: today
    }
  }

  const currentStage = progress.stage as 0 | 1 | 2 | 3 | 4
  const newStage = (currentStage + 1) as Stage
  return {
    stage: newStage,
    firstLearnedOn,
    nextReviewOn: newStage === 5 ? null : addBusinessDays(today, KNOWN_INTERVALS[currentStage as 0 | 1 | 2 | 3]),
    lastAnsweredOn: today
  }
}

export function adjustProgressStage(current: Progress | undefined, stage: Stage, today: string): Progress {
  if (!isBusinessDate(today)) throw new Error('调整日期无效')
  if (![0, 1, 2, 3, 4, 5].includes(stage)) throw new Error('阶段无效')

  const progress = current ? { ...current } : createInitialProgress()
  if (stage === 0) {
    return { ...progress, stage: 0, firstLearnedOn: null, nextReviewOn: null }
  }
  if (stage === 5) {
    return {
      ...progress,
      stage: 5,
      firstLearnedOn: progress.firstLearnedOn ?? today,
      nextReviewOn: null
    }
  }
  return {
    ...progress,
    stage,
    firstLearnedOn: progress.firstLearnedOn ?? today,
    nextReviewOn: addBusinessDays(today, TARGET_STAGE_INTERVALS[stage])
  }
}
