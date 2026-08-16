import type { AppState, DailyLog, Progress, TaskKind, TaskPlanItem, TaskSnapshot, TaskView } from '@shared/types'
import { createInitialProgress } from '@shared/types'
import { isBusinessDate } from './date'

export function planTodayTasks(state: AppState, today: string): TaskPlanItem[] {
  if (!isBusinessDate(today)) throw new Error('调度日期无效')

  const existing = state.dailyLogs[today]
  if (existing) return existing.tasks.map((task) => ({ problemId: task.problemId, kind: task.kind }))

  const problemIds = new Set(state.problems.map((problem) => problem.id))
  const carryoverIds = new Set<string>()
  const carryover: TaskPlanItem[] = []

  Object.values(state.dailyLogs)
    .filter((log) => log.date < today)
    .sort((a, b) => a.date.localeCompare(b.date))
    .forEach((log) => {
      log.tasks
        .filter((task) => task.status === 'pending')
        .sort((a, b) => a.order - b.order)
        .forEach((task) => {
          if (problemIds.has(task.problemId) && !carryoverIds.has(task.problemId)) {
            carryoverIds.add(task.problemId)
            carryover.push({ problemId: task.problemId, kind: 'carryover' })
          }
        })
    })

  const reviews = state.problems
    .filter((problem) => {
      if (carryoverIds.has(problem.id)) return false
      const progress = state.progress[problem.id]
      return Boolean(progress && progress.stage < 5 && progress.nextReviewOn && progress.nextReviewOn <= today)
    })
    .sort((left, right) => {
      const leftProgress = state.progress[left.id] as Progress
      const rightProgress = state.progress[right.id] as Progress
      return (
        (leftProgress.nextReviewOn as string).localeCompare(rightProgress.nextReviewOn as string) ||
        left.createdAt.localeCompare(right.createdAt) ||
        left.id.localeCompare(right.id)
      )
    })
    .map<TaskPlanItem>((problem) => ({ problemId: problem.id, kind: 'review' }))

  const assignedIds = new Set(
    Object.values(state.dailyLogs).flatMap((log) => log.tasks.map((task) => task.problemId))
  )
  const newProblems = state.problems
    .filter((problem) => {
      if (carryoverIds.has(problem.id) || assignedIds.has(problem.id)) return false
      const progress = state.progress[problem.id]
      return !progress || (progress.stage === 0 && progress.nextReviewOn === null && progress.firstLearnedOn === null)
    })
    .sort((left, right) => left.createdAt.localeCompare(right.createdAt) || left.id.localeCompare(right.id))
    .slice(0, state.settings.dailyNew)
    .map<TaskPlanItem>((problem) => ({ problemId: problem.id, kind: 'new' }))

  return [...carryover, ...reviews, ...newProblems]
}

export function snapshotFromLog(state: AppState, log: DailyLog): TaskSnapshot {
  return buildSnapshot(state, log.date, log.tasks, true, Boolean(log.completedAt))
}

export function previewSnapshot(state: AppState, today: string): TaskSnapshot {
  const existing = state.dailyLogs[today]
  if (existing) return snapshotFromLog(state, existing)
  const tasks = planTodayTasks(state, today).map((item, order) => ({
    taskId: `preview:${today}:${item.problemId}`,
    problemId: item.problemId,
    date: today,
    kind: item.kind,
    order,
    status: 'pending' as const,
    answeredAt: null
  }))
  return buildSnapshot(state, today, tasks, false, tasks.length === 0)
}

function buildSnapshot(
  state: AppState,
  date: string,
  tasks: DailyLog['tasks'],
  started: boolean,
  completed: boolean
): TaskSnapshot {
  const problems = new Map(state.problems.map((problem) => [problem.id, problem]))
  const views = tasks
    .map<TaskView | null>((task) => {
      const problem = problems.get(task.problemId)
      if (!problem) return null
      return {
        ...task,
        problem,
        progress: state.progress[problem.id] ?? createInitialProgress()
      }
    })
    .filter((task): task is TaskView => task !== null)
    .sort((a, b) => a.order - b.order)

  const counts: Record<TaskKind, number> = { carryover: 0, review: 0, new: 0 }
  views.forEach((task) => (counts[task.kind] += 1))
  return {
    date,
    started,
    completed,
    completedCount: views.filter((task) => task.status === 'done').length,
    totalCount: views.length,
    counts,
    tasks: views
  }
}
