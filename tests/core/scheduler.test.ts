import { describe, expect, it } from 'vitest'
import type { AppState, DailyLog, Problem, Progress } from '@shared/types'
import { createInitialState } from '@shared/types'
import { planTodayTasks, previewSnapshot } from '@core/scheduler'

function problem(id: string, createdAt: string): Problem {
  return { id, title: id, url: null, createdAt, updatedAt: createdAt }
}

function learned(stage: Progress['stage'], nextReviewOn: string | null): Progress {
  return { stage, firstLearnedOn: '2026-08-01', nextReviewOn, lastAnsweredOn: '2026-08-01' }
}

function log(date: string, items: Array<[string, 'pending' | 'done']>): DailyLog {
  return {
    date,
    generatedAt: `${date}T01:00:00.000Z`,
    startedAt: `${date}T01:00:00.000Z`,
    completedAt: null,
    tasks: items.map(([problemId, status], order) => ({
      taskId: `${date}-${problemId}`,
      problemId,
      date,
      kind: 'new',
      order,
      status,
      answeredAt: status === 'done' ? `${date}T02:00:00.000Z` : null
    }))
  }
}

describe('daily scheduler', () => {
  it('orders carryover, all due reviews, then the new quota in library order', () => {
    const state: AppState = createInitialState()
    state.settings.dailyNew = 2
    state.problems = [
      problem('new-late', '2026-08-05T00:00:00.000Z'),
      problem('review-late', '2026-08-02T00:00:00.000Z'),
      problem('carry', '2026-08-01T00:00:00.000Z'),
      problem('new-early', '2026-08-03T00:00:00.000Z'),
      problem('review-early', '2026-08-04T00:00:00.000Z'),
      problem('new-third', '2026-08-06T00:00:00.000Z')
    ]
    state.progress['review-late'] = learned(2, '2026-08-14')
    state.progress['review-early'] = learned(1, '2026-08-10')
    state.dailyLogs['2026-08-14'] = log('2026-08-14', [['carry', 'pending']])

    expect(planTodayTasks(state, '2026-08-15')).toEqual([
      { problemId: 'carry', kind: 'carryover' },
      { problemId: 'review-early', kind: 'review' },
      { problemId: 'review-late', kind: 'review' },
      { problemId: 'new-late', kind: 'new' },
      { problemId: 'new-early', kind: 'new' }
    ])
  })

  it('does not count carryover against the new quota or assign learned stage-zero as new', () => {
    const state = createInitialState()
    state.settings.dailyNew = 1
    state.problems = [
      problem('carry', '2026-08-01T00:00:00.000Z'),
      problem('unknown-before', '2026-08-02T00:00:00.000Z'),
      problem('fresh', '2026-08-03T00:00:00.000Z')
    ]
    state.dailyLogs['2026-08-14'] = log('2026-08-14', [['carry', 'pending']])
    state.progress['unknown-before'] = learned(0, '2026-08-16')
    expect(planTodayTasks(state, '2026-08-15')).toEqual([
      { problemId: 'carry', kind: 'carryover' },
      { problemId: 'fresh', kind: 'new' }
    ])
  })

  it('returns the same locked snapshot on the same day', () => {
    const state = createInitialState()
    state.problems = [problem('locked', '2026-08-01T00:00:00.000Z'), problem('new', '2026-08-02T00:00:00.000Z')]
    state.dailyLogs['2026-08-15'] = log('2026-08-15', [['locked', 'pending']])
    const snapshot = previewSnapshot(state, '2026-08-15')
    expect(snapshot.started).toBe(true)
    expect(snapshot.tasks.map((task) => task.problem.id)).toEqual(['locked'])
  })

  it('deduplicates a problem pending in more than one older log', () => {
    const state = createInitialState()
    state.problems = [problem('carry', '2026-08-01T00:00:00.000Z')]
    state.dailyLogs['2026-08-13'] = log('2026-08-13', [['carry', 'pending']])
    state.dailyLogs['2026-08-14'] = log('2026-08-14', [['carry', 'pending']])
    expect(planTodayTasks(state, '2026-08-15')).toEqual([{ problemId: 'carry', kind: 'carryover' }])
  })

  it('keeps new questions in library order when a login day was missed', () => {
    const state = createInitialState()
    state.settings.dailyNew = 2
    state.problems = [
      problem('first', '2026-08-15T00:00:00.000Z'),
      problem('second', '2026-08-15T00:00:00.000Z'),
      problem('third', '2026-08-15T00:00:00.000Z'),
      problem('fourth', '2026-08-15T00:00:00.000Z'),
      problem('fifth', '2026-08-15T00:00:00.000Z')
    ]
    state.dailyLogs['2026-08-15'] = log('2026-08-15', [
      ['first', 'done'],
      ['second', 'done']
    ])

    expect(planTodayTasks(state, '2026-08-17')).toEqual([
      { problemId: 'third', kind: 'new' },
      { problemId: 'fourth', kind: 'new' },
      { problemId: 'fifth', kind: 'new' }
    ])
  })
})
