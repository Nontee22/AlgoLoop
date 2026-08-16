import { contextBridge, ipcRenderer } from 'electron'
import type { AddProblemsInput, Answer, Api, Stage } from '@shared/types'
import { IPC } from '@shared/ipc-contract'

const api: Api = {
  getState: () => ipcRenderer.invoke(IPC.getState),
  getStorageStatus: () => ipcRenderer.invoke(IPC.getStorageStatus),
  previewTodayTasks: () => ipcRenderer.invoke(IPC.previewTodayTasks),
  startTodaySession: () => ipcRenderer.invoke(IPC.startTodaySession),
  answerTask: (taskId: string, answer: Answer) => ipcRenderer.invoke(IPC.answerTask, taskId, answer),
  undoLastAnswer: (taskId: string) => ipcRenderer.invoke(IPC.undoLastAnswer, taskId),
  addProblems: (input: AddProblemsInput) => ipcRenderer.invoke(IPC.addProblems, input),
  deleteProblem: (problemId: string) => ipcRenderer.invoke(IPC.deleteProblem, problemId),
  setReviewStage: (problemId: string, stage: Stage) => ipcRenderer.invoke(IPC.setReviewStage, problemId, stage),
  saveSettings: (input: { dailyNew: number }) => ipcRenderer.invoke(IPC.saveSettings, input),
  resetProgress: () => ipcRenderer.invoke(IPC.resetProgress),
  openExternal: (url: string) => ipcRenderer.invoke(IPC.openExternal, url)
}

contextBridge.exposeInMainWorld('algoLoop', api)
