import { reactive } from 'vue'
import type { AddProblemsResult, Answer, AppState, Stage, StorageStatus, TaskSnapshot } from '@shared/types'

type StoreState = {
  appState: AppState | null
  snapshot: TaskSnapshot | null
  storageStatus: StorageStatus | null
  loading: boolean
  busy: boolean
  error: string | null
  notice: string | null
  undoTaskId: string | null
}

const state = reactive<StoreState>({
  appState: null,
  snapshot: null,
  storageStatus: null,
  loading: true,
  busy: false,
  error: null,
  notice: null,
  undoTaskId: null
})

let noticeTimer: number | undefined

async function load(): Promise<void> {
  state.loading = true
  state.error = null
  try {
    const [appState, snapshot, storageStatus] = await Promise.all([
      window.algoLoop.getState(),
      window.algoLoop.previewTodayTasks(),
      window.algoLoop.getStorageStatus()
    ])
    state.appState = appState
    state.snapshot = snapshot
    state.storageStatus = storageStatus
    if (storageStatus.recoveredFromBackup) showNotice('已从安全备份恢复本地数据')
  } catch (error) {
    state.error = errorMessage(error)
  } finally {
    state.loading = false
  }
}

async function refresh(preview = true): Promise<void> {
  const appState = await window.algoLoop.getState()
  state.appState = appState
  if (preview) state.snapshot = await window.algoLoop.previewTodayTasks()
}

async function startSession(): Promise<void> {
  await run(async () => {
    state.snapshot = await window.algoLoop.startTodaySession()
    state.appState = await window.algoLoop.getState()
    state.undoTaskId = null
  })
}

async function answer(taskId: string, answerValue: Answer): Promise<void> {
  await run(async () => {
    state.snapshot = await window.algoLoop.answerTask(taskId, answerValue)
    state.appState = await window.algoLoop.getState()
    state.undoTaskId = taskId
  })
}

async function undo(): Promise<void> {
  if (!state.undoTaskId) return
  const taskId = state.undoTaskId
  await run(async () => {
    state.snapshot = await window.algoLoop.undoLastAnswer(taskId)
    state.appState = await window.algoLoop.getState()
    state.undoTaskId = null
    showNotice('已撤销上一题的回答')
  })
}

async function addProblems(text: string): Promise<AddProblemsResult | null> {
  let result: AddProblemsResult | null = null
  await run(async () => {
    result = await window.algoLoop.addProblems({ text })
    await refresh(true)
    state.undoTaskId = null
  })
  return result
}

async function deleteProblem(problemId: string): Promise<void> {
  await run(async () => {
    await window.algoLoop.deleteProblem(problemId)
    await refresh(true)
    state.undoTaskId = null
    showNotice('题目已删除')
  })
}

async function setStage(problemId: string, stage: Stage): Promise<void> {
  await run(async () => {
    await window.algoLoop.setReviewStage(problemId, stage)
    await refresh(true)
    state.undoTaskId = null
    showNotice('复习阶段已更新')
  })
}

async function saveDailyNew(dailyNew: number): Promise<void> {
  await run(async () => {
    await window.algoLoop.saveSettings({ dailyNew })
    await refresh(true)
    state.undoTaskId = null
    showNotice('每日计划已保存')
  })
}

async function resetProgress(): Promise<void> {
  await run(async () => {
    await window.algoLoop.resetProgress()
    await refresh(true)
    state.undoTaskId = null
    showNotice('全部学习进度已重置')
  })
}

async function openExternal(url: string): Promise<void> {
  await run(() => window.algoLoop.openExternal(url), false)
}

async function run(action: () => Promise<void>, globalBusy = true): Promise<void> {
  if (globalBusy && state.busy) return
  if (globalBusy) state.busy = true
  state.error = null
  try {
    await action()
  } catch (error) {
    state.error = errorMessage(error)
  } finally {
    if (globalBusy) state.busy = false
  }
}

function clearError(): void {
  state.error = null
}

function showNotice(message: string): void {
  state.notice = message
  if (noticeTimer) window.clearTimeout(noticeTimer)
  noticeTimer = window.setTimeout(() => (state.notice = null), 3_200)
}

function errorMessage(error: unknown): string {
  const message = error instanceof Error ? error.message : String(error)
  return message.replace(/^Error invoking remote method '[^']+': Error: /, '')
}

export function useAppStore() {
  return {
    state,
    load,
    refresh,
    startSession,
    answer,
    undo,
    addProblems,
    deleteProblem,
    setStage,
    saveDailyNew,
    resetProgress,
    openExternal,
    clearError,
    showNotice
  }
}
