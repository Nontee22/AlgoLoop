import { ipcMain, shell } from 'electron'
import type { AddProblemsInput, Answer, Stage } from '@shared/types'
import { IPC } from '@shared/ipc-contract'
import { AlgoLoopService } from './service'

export function registerIpc(service: AlgoLoopService): void {
  ipcMain.handle(IPC.getState, () => service.getState())
  ipcMain.handle(IPC.getStorageStatus, () => service.storageStatus)
  ipcMain.handle(IPC.previewTodayTasks, () => service.previewTodayTasks())
  ipcMain.handle(IPC.startTodaySession, () => service.startTodaySession())
  ipcMain.handle(IPC.answerTask, (_event, taskId: string, answer: Answer) => service.answerTask(taskId, answer))
  ipcMain.handle(IPC.undoLastAnswer, (_event, taskId: string) => service.undoLastAnswer(taskId))
  ipcMain.handle(IPC.addProblems, (_event, input: AddProblemsInput) => service.addProblems(input))
  ipcMain.handle(IPC.deleteProblem, (_event, problemId: string) => service.deleteProblem(problemId))
  ipcMain.handle(IPC.setReviewStage, (_event, problemId: string, stage: Stage) =>
    service.setReviewStage(problemId, stage)
  )
  ipcMain.handle(IPC.saveSettings, (_event, input: { dailyNew: number }) => service.saveSettings(input))
  ipcMain.handle(IPC.resetProgress, () => service.resetProgress())
  ipcMain.handle(IPC.openExternal, async (_event, rawUrl: string) => {
    if (typeof rawUrl !== 'string' || rawUrl.length > 2_048) throw new Error('链接无效')
    let url: URL
    try {
      url = new URL(rawUrl)
    } catch {
      throw new Error('链接格式无效')
    }
    if (url.protocol !== 'http:' && url.protocol !== 'https:') throw new Error('只允许打开 http/https 链接')
    await shell.openExternal(url.toString())
  })
}
