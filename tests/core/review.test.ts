import { describe, expect, it } from 'vitest'
import type { Progress, Stage } from '@shared/types'
import { adjustProgressStage, answerProgress } from '@core/review'

const progress = (stage: Stage, nextReviewOn: string | null = '2026-08-15'): Progress => ({
  stage,
  firstLearnedOn: stage === 0 ? null : '2026-08-01',
  nextReviewOn,
  lastAnsweredOn: null
})

describe('review state machine', () => {
  it.each([
    [0, 1, '2026-08-16'],
    [1, 2, '2026-08-16'],
    [2, 3, '2026-08-19'],
    [3, 4, '2026-08-29'],
    [4, 5, null]
  ] as const)('moves known stage %s to %s', (current, expected, nextDate) => {
    const result = answerProgress(progress(current), 'known', '2026-08-15')
    expect(result.stage).toBe(expected)
    expect(result.nextReviewOn).toBe(nextDate)
    expect(result.lastAnsweredOn).toBe('2026-08-15')
  })

  it('keeps the stage and schedules tomorrow when unknown', () => {
    const result = answerProgress(progress(3), 'unknown', '2026-08-15')
    expect(result.stage).toBe(3)
    expect(result.nextReviewOn).toBe('2026-08-16')
  })

  it('records first learning even when a new problem is unknown', () => {
    const result = answerProgress(undefined, 'unknown', '2026-08-15')
    expect(result).toEqual({
      stage: 0,
      firstLearnedOn: '2026-08-15',
      nextReviewOn: '2026-08-16',
      lastAnsweredOn: '2026-08-15'
    })
  })

  it('does not allow normal answers for mastered problems', () => {
    expect(() => answerProgress(progress(5, null), 'known', '2026-08-15')).toThrow('已掌握')
  })

  it('manually adjusts every stage with its target interval', () => {
    expect(adjustProgressStage(undefined, 1, '2026-08-15').nextReviewOn).toBe('2026-08-16')
    expect(adjustProgressStage(undefined, 2, '2026-08-15').nextReviewOn).toBe('2026-08-16')
    expect(adjustProgressStage(undefined, 3, '2026-08-15').nextReviewOn).toBe('2026-08-19')
    expect(adjustProgressStage(undefined, 4, '2026-08-15').nextReviewOn).toBe('2026-08-29')
    expect(adjustProgressStage(undefined, 5, '2026-08-15').nextReviewOn).toBeNull()
    expect(adjustProgressStage(progress(4), 0, '2026-08-15')).toMatchObject({
      stage: 0,
      firstLearnedOn: null,
      nextReviewOn: null
    })
  })
})
