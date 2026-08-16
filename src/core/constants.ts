import type { Stage } from '@shared/types'

export const TITLE_MAX_LENGTH = 200
export const STAGES: Stage[] = [0, 1, 2, 3, 4, 5]

export const STAGE_LABELS: Record<Stage, string> = {
  0: '新题',
  1: '第 1 轮',
  2: '第 2 轮',
  3: '第 3 轮',
  4: '第 4 轮',
  5: '已掌握'
}

export const TARGET_STAGE_INTERVALS: Record<1 | 2 | 3 | 4, number> = {
  1: 1,
  2: 1,
  3: 4,
  4: 14
}
