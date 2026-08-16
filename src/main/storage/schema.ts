import type { AppState, DailyLog, DailyTask, Problem, Progress, Settings, Stage } from '@shared/types'
import { isBusinessDate } from '@core/date'
import { normalizeHttpUrl, normalizeTitle } from '@core/normalize'

export class StateValidationError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'StateValidationError'
  }
}

export function validateState(value: unknown): AppState {
  if (!isRecord(value)) fail('状态文件不是对象')
  if (value.schemaVersion !== 1) fail('不支持的状态文件版本')
  if (!Array.isArray(value.problems)) fail('problems 必须是数组')
  if (!isRecord(value.progress)) fail('progress 必须是对象')
  if (!isRecord(value.settings)) fail('settings 必须是对象')
  if (!isRecord(value.dailyLogs)) fail('dailyLogs 必须是对象')

  const problems = value.problems.map(validateProblem)
  const problemIds = new Set<string>()
  for (const problem of problems) {
    if (problemIds.has(problem.id)) fail(`题目 ID 重复：${problem.id}`)
    problemIds.add(problem.id)
  }

  const progress: Record<string, Progress> = {}
  for (const [problemId, item] of Object.entries(value.progress)) {
    if (!problemIds.has(problemId)) continue
    progress[problemId] = validateProgress(item, problemId)
  }

  const settings = validateSettings(value.settings)
  const dailyLogs: Record<string, DailyLog> = {}
  const taskIds = new Set<string>()
  for (const [date, item] of Object.entries(value.dailyLogs)) {
    if (!isBusinessDate(date)) fail(`日志日期无效：${date}`)
    const log = validateDailyLog(item, date, problemIds)
    for (const task of log.tasks) {
      if (taskIds.has(task.taskId)) fail(`任务 ID 重复：${task.taskId}`)
      taskIds.add(task.taskId)
    }
    dailyLogs[date] = log
  }

  return { schemaVersion: 1, problems, progress, settings, dailyLogs }
}

function validateProblem(value: unknown, index: number): Problem {
  if (!isRecord(value)) fail(`problems[${index}] 不是对象`)
  const id = requireNonEmptyString(value.id, `problems[${index}].id`)
  const title = normalizeTitle(requireNonEmptyString(value.title, `problems[${index}].title`))
  if (title.length > 200) fail(`problems[${index}].title 过长`)
  let url: string | null = null
  if (value.url !== null) {
    if (typeof value.url !== 'string') fail(`problems[${index}].url 无效`)
    url = normalizeHttpUrl(value.url)
    if (!url) fail(`problems[${index}].url 协议无效`)
  }
  const createdAt = requireIsoTimestamp(value.createdAt, `problems[${index}].createdAt`)
  const updatedAt = requireIsoTimestamp(value.updatedAt, `problems[${index}].updatedAt`)
  return { id, title, url, createdAt, updatedAt }
}

function validateProgress(value: unknown, problemId: string): Progress {
  if (!isRecord(value)) fail(`题目 ${problemId} 的进度不是对象`)
  const stage = value.stage
  if (!isStage(stage)) fail(`题目 ${problemId} 的阶段无效`)
  const firstLearnedOn = nullableDate(value.firstLearnedOn, `${problemId}.firstLearnedOn`)
  const nextReviewOn = nullableDate(value.nextReviewOn, `${problemId}.nextReviewOn`)
  const lastAnsweredOn = nullableDate(value.lastAnsweredOn, `${problemId}.lastAnsweredOn`)
  if (stage === 5 && nextReviewOn !== null) fail(`题目 ${problemId} 已掌握但仍有复习日期`)
  return { stage, firstLearnedOn, nextReviewOn, lastAnsweredOn }
}

function validateSettings(value: Record<string, unknown>): Settings {
  if (![1, 2, 3, 4, 5].includes(value.dailyNew as number)) fail('dailyNew 必须是 1 到 5')
  if (value.timezone !== 'system') fail('timezone 必须是 system')
  return { dailyNew: value.dailyNew as Settings['dailyNew'], timezone: 'system' }
}

function validateDailyLog(
  value: unknown,
  expectedDate: string,
  problemIds: Set<string>
): DailyLog {
  if (!isRecord(value)) fail(`日志 ${expectedDate} 不是对象`)
  if (value.date !== expectedDate) fail(`日志 ${expectedDate} 的日期不一致`)
  const generatedAt = requireIsoTimestamp(value.generatedAt, `${expectedDate}.generatedAt`)
  const startedAt = nullableTimestamp(value.startedAt, `${expectedDate}.startedAt`)
  const completedAt = nullableTimestamp(value.completedAt, `${expectedDate}.completedAt`)
  if (!Array.isArray(value.tasks)) fail(`日志 ${expectedDate} 的 tasks 不是数组`)
  const tasks = value.tasks.map((task, index) => validateDailyTask(task, expectedDate, index, problemIds))
  return { date: expectedDate, generatedAt, startedAt, completedAt, tasks }
}

function validateDailyTask(
  value: unknown,
  logDate: string,
  index: number,
  problemIds: Set<string>
): DailyTask {
  if (!isRecord(value)) fail(`${logDate}.tasks[${index}] 不是对象`)
  const taskId = requireNonEmptyString(value.taskId, `${logDate}.tasks[${index}].taskId`)
  const problemId = requireNonEmptyString(value.problemId, `${logDate}.tasks[${index}].problemId`)
  if (value.date !== logDate) fail(`${taskId} 的日期与日志不一致`)
  if (!['carryover', 'review', 'new'].includes(value.kind as string)) fail(`${taskId} 的类型无效`)
  if (!Number.isInteger(value.order) || (value.order as number) < 0) fail(`${taskId} 的顺序无效`)
  if (value.status !== 'pending' && value.status !== 'done') fail(`${taskId} 的状态无效`)
  if (value.status === 'pending' && !problemIds.has(problemId)) fail(`${taskId} 指向不存在的题目`)
  const answeredAt = nullableTimestamp(value.answeredAt, `${taskId}.answeredAt`)
  return {
    taskId,
    problemId,
    date: logDate,
    kind: value.kind as DailyTask['kind'],
    order: value.order as number,
    status: value.status,
    answeredAt
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isStage(value: unknown): value is Stage {
  return Number.isInteger(value) && (value as number) >= 0 && (value as number) <= 5
}

function requireNonEmptyString(value: unknown, field: string): string {
  if (typeof value !== 'string' || !value.trim()) fail(`${field} 必须是非空字符串`)
  return value.trim()
}

function requireIsoTimestamp(value: unknown, field: string): string {
  if (typeof value !== 'string' || Number.isNaN(Date.parse(value))) fail(`${field} 不是 ISO 时间戳`)
  return value
}

function nullableTimestamp(value: unknown, field: string): string | null {
  if (value === null) return null
  return requireIsoTimestamp(value, field)
}

function nullableDate(value: unknown, field: string): string | null {
  if (value === null) return null
  if (!isBusinessDate(value)) fail(`${field} 不是业务日期`)
  return value
}

function fail(message: string): never {
  throw new StateValidationError(message)
}
