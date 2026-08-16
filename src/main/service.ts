import { randomUUID } from 'node:crypto'
import type {
  AddProblemsInput,
  AddProblemsResult,
  Answer,
  AppState,
  Settings,
  Stage,
  TaskSnapshot
} from '@shared/types'
import { createInitialProgress } from '@shared/types'
import { localBusinessDate } from '@core/date'
import { parseImportText } from '@core/import-parser'
import { normalizeTitle, titleKey, urlKey } from '@core/normalize'
import { adjustProgressStage, answerProgress } from '@core/review'
import { planTodayTasks, previewSnapshot, snapshotFromLog } from '@core/scheduler'
import { StorageRepository } from './storage/repository'

type Clock = { now(): Date }
type UndoRecord = { taskId: string; date: string; before: AppState }

export class AlgoLoopService {
  private undoRecord: UndoRecord | null = null

  constructor(
    private readonly repository: StorageRepository,
    private readonly clock: Clock = { now: () => new Date() }
  ) {}

  get storageStatus(): { dataDirectory: string; recoveredFromBackup: boolean } {
    return {
      dataDirectory: this.repository.dataDirectory,
      recoveredFromBackup: this.repository.recoveredFromBackup
    }
  }

  getState(): Promise<AppState> {
    return this.repository.read()
  }

  async previewTodayTasks(): Promise<TaskSnapshot> {
    const state = await this.repository.read()
    return previewSnapshot(state, this.today())
  }

  async startTodaySession(): Promise<TaskSnapshot> {
    const today = this.today()
    const now = this.nowIso()
    const transaction = await this.repository.transaction((state) => {
      if (state.dailyLogs[today]) return today
      const plan = planTodayTasks(state, today)
      state.dailyLogs[today] = {
        date: today,
        generatedAt: now,
        startedAt: now,
        completedAt: plan.length === 0 ? now : null,
        tasks: plan.map((item, order) => ({
          taskId: randomUUID(),
          problemId: item.problemId,
          date: today,
          kind: item.kind,
          order,
          status: 'pending',
          answeredAt: null
        }))
      }
      return today
    })
    return snapshotFromLog(transaction.state, transaction.state.dailyLogs[transaction.result]!)
  }

  async answerTask(taskId: string, answer: Answer): Promise<TaskSnapshot> {
    if (typeof taskId !== 'string' || !taskId.trim()) throw new Error('任务 ID 无效')
    if (answer !== 'known' && answer !== 'unknown') throw new Error('回答类型无效')
    const now = this.nowIso()
    let changed = false
    const transaction = await this.repository.transaction((state) => {
      const located = findTask(state, taskId)
      if (!located) throw new Error('任务不存在或已失效')
      const { log, task } = located
      if (task.status === 'done') return log.date
      const problem = state.problems.find((item) => item.id === task.problemId)
      if (!problem) throw new Error('任务对应的题目已不存在')

      state.progress[problem.id] = answerProgress(state.progress[problem.id], answer, log.date)
      for (const candidateLog of Object.values(state.dailyLogs)) {
        for (const candidate of candidateLog.tasks) {
          if (
            candidate.problemId === problem.id &&
            candidate.status === 'pending' &&
            candidateLog.date <= log.date
          ) {
            candidate.status = 'done'
            candidate.answeredAt = now
          }
        }
        if (!candidateLog.completedAt && candidateLog.tasks.every((item) => item.status === 'done')) {
          candidateLog.completedAt = now
        }
      }
      changed = true
      return log.date
    })
    if (changed) {
      this.undoRecord = { taskId, date: transaction.result, before: transaction.before }
    }
    return snapshotFromLog(transaction.state, transaction.state.dailyLogs[transaction.result]!)
  }

  async undoLastAnswer(taskId: string): Promise<TaskSnapshot> {
    if (!this.undoRecord || this.undoRecord.taskId !== taskId) {
      throw new Error('只能撤销最近一次回答')
    }
    const record = this.undoRecord
    this.undoRecord = null
    const state = await this.repository.replaceState(record.before)
    const log = state.dailyLogs[record.date]
    if (!log) throw new Error('撤销后的任务日志不存在')
    return snapshotFromLog(state, log)
  }

  async addProblems(input: AddProblemsInput): Promise<AddProblemsResult> {
    if (!input || typeof input.text !== 'string') throw new Error('导入内容无效')
    if (input.text.length > 1_000_000) throw new Error('单次导入内容不能超过 1 MB')
    const rows = parseImportText(input.text)
    const now = this.nowIso()
    this.undoRecord = null
    const transaction = await this.repository.transaction((state) => {
      const result: AddProblemsResult = { added: [], duplicates: [], invalid: [] }
      const existingUrls = new Set(state.problems.flatMap((problem) => (problem.url ? [urlKey(problem.url)!] : [])))
      const existingTitles = new Set(state.problems.map((problem) => titleKey(problem.title)))

      for (const row of rows) {
        if (row.error) {
          result.invalid.push({ ...row, reason: row.error })
          continue
        }
        const normalizedTitle = normalizeTitle(row.title)
        const normalizedUrlKey = row.url ? urlKey(row.url) : null
        const duplicate = normalizedUrlKey
          ? existingUrls.has(normalizedUrlKey)
          : existingTitles.has(titleKey(normalizedTitle))
        if (duplicate) {
          result.duplicates.push({ ...row, reason: row.url ? '链接已存在' : '题目名称已存在' })
          continue
        }
        const id = randomUUID()
        state.problems.push({
          id,
          title: normalizedTitle,
          url: row.url,
          createdAt: now,
          updatedAt: now
        })
        existingTitles.add(titleKey(normalizedTitle))
        if (normalizedUrlKey) existingUrls.add(normalizedUrlKey)
        result.added.push({
          line: row.line,
          lineEnd: row.lineEnd,
          title: normalizedTitle,
          url: row.url,
          problemId: id
        })
      }
      return result
    })
    return transaction.result
  }

  async deleteProblem(problemId: string): Promise<void> {
    assertId(problemId)
    const now = this.nowIso()
    this.undoRecord = null
    await this.repository.transaction((state) => {
      const index = state.problems.findIndex((problem) => problem.id === problemId)
      if (index < 0) throw new Error('题目不存在')
      state.problems.splice(index, 1)
      delete state.progress[problemId]
      for (const log of Object.values(state.dailyLogs)) {
        log.tasks = log.tasks.filter((task) => task.problemId !== problemId || task.status === 'done')
        log.tasks.forEach((task, order) => (task.order = order))
        if (!log.completedAt && log.tasks.every((task) => task.status === 'done')) log.completedAt = now
      }
    })
  }

  async setReviewStage(problemId: string, stage: Stage): Promise<void> {
    assertId(problemId)
    if (![0, 1, 2, 3, 4, 5].includes(stage)) throw new Error('阶段无效')
    const today = this.today()
    this.undoRecord = null
    await this.repository.transaction((state) => {
      if (!state.problems.some((problem) => problem.id === problemId)) throw new Error('题目不存在')
      state.progress[problemId] = adjustProgressStage(state.progress[problemId], stage, today)
    })
  }

  async saveSettings(input: { dailyNew: number }): Promise<Settings> {
    if (!input || !Number.isInteger(input.dailyNew) || input.dailyNew < 1 || input.dailyNew > 5) {
      throw new Error('每日新题数必须是 1 到 5')
    }
    this.undoRecord = null
    const transaction = await this.repository.transaction((state) => {
      state.settings = { dailyNew: input.dailyNew as Settings['dailyNew'], timezone: 'system' }
      return state.settings
    })
    return transaction.result
  }

  async resetProgress(): Promise<void> {
    this.undoRecord = null
    await this.repository.transaction((state) => {
      state.progress = {}
      state.dailyLogs = {}
      for (const problem of state.problems) {
        state.progress[problem.id] = createInitialProgress()
      }
    })
  }

  private today(): string {
    return localBusinessDate(this.clock.now())
  }

  private nowIso(): string {
    return this.clock.now().toISOString()
  }
}

function findTask(state: AppState, taskId: string) {
  for (const log of Object.values(state.dailyLogs)) {
    const task = log.tasks.find((item) => item.taskId === taskId)
    if (task) return { log, task }
  }
  return null
}

function assertId(value: unknown): asserts value is string {
  if (typeof value !== 'string' || !value.trim() || value.length > 100) throw new Error('ID 无效')
}
