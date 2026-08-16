export type Stage = 0 | 1 | 2 | 3 | 4 | 5
export type TaskKind = 'carryover' | 'review' | 'new'
export type TaskStatus = 'pending' | 'done'
export type Answer = 'known' | 'unknown'

export type Problem = {
  id: string
  title: string
  url: string | null
  createdAt: string
  updatedAt: string
}

export type Progress = {
  stage: Stage
  firstLearnedOn: string | null
  nextReviewOn: string | null
  lastAnsweredOn: string | null
}

export type DailyTask = {
  taskId: string
  problemId: string
  date: string
  kind: TaskKind
  order: number
  status: TaskStatus
  answeredAt: string | null
}

export type DailyLog = {
  date: string
  generatedAt: string
  startedAt: string | null
  completedAt: string | null
  tasks: DailyTask[]
}

export type Settings = {
  dailyNew: 1 | 2 | 3 | 4 | 5
  timezone: 'system'
}

export type AppState = {
  schemaVersion: 1
  problems: Problem[]
  progress: Record<string, Progress>
  settings: Settings
  dailyLogs: Record<string, DailyLog>
}

export type TaskPlanItem = {
  problemId: string
  kind: TaskKind
}

export type TaskView = DailyTask & {
  problem: Problem
  progress: Progress
}

export type TaskSnapshot = {
  date: string
  started: boolean
  completed: boolean
  completedCount: number
  totalCount: number
  counts: Record<TaskKind, number>
  tasks: TaskView[]
}

export type ImportIssue = {
  line: number
  lineEnd: number
  raw: string
  title: string
  url: string | null
  reason: string
}

export type ImportSuccess = {
  line: number
  lineEnd: number
  title: string
  url: string | null
  problemId: string
}

export type AddProblemsInput = {
  text: string
}

export type AddProblemsResult = {
  added: ImportSuccess[]
  duplicates: ImportIssue[]
  invalid: ImportIssue[]
}

export type ParsedImportRow = {
  line: number
  lineEnd: number
  raw: string
  title: string
  url: string | null
  error: string | null
}

export type StorageStatus = {
  dataDirectory: string
  recoveredFromBackup: boolean
}

export type Api = {
  getState(): Promise<AppState>
  getStorageStatus(): Promise<StorageStatus>
  previewTodayTasks(): Promise<TaskSnapshot>
  startTodaySession(): Promise<TaskSnapshot>
  answerTask(taskId: string, answer: Answer): Promise<TaskSnapshot>
  undoLastAnswer(taskId: string): Promise<TaskSnapshot>
  addProblems(input: AddProblemsInput): Promise<AddProblemsResult>
  deleteProblem(problemId: string): Promise<void>
  setReviewStage(problemId: string, stage: Stage): Promise<void>
  saveSettings(input: { dailyNew: number }): Promise<Settings>
  resetProgress(): Promise<void>
  openExternal(url: string): Promise<void>
}

export const createInitialState = (): AppState => ({
  schemaVersion: 1,
  problems: [],
  progress: {},
  settings: { dailyNew: 3, timezone: 'system' },
  dailyLogs: {}
})

export const createInitialProgress = (): Progress => ({
  stage: 0,
  firstLearnedOn: null,
  nextReviewOn: null,
  lastAnsweredOn: null
})
