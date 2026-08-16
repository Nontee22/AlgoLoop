export const IPC = {
  getState: 'algoloop:get-state',
  getStorageStatus: 'algoloop:get-storage-status',
  previewTodayTasks: 'algoloop:preview-today-tasks',
  startTodaySession: 'algoloop:start-today-session',
  answerTask: 'algoloop:answer-task',
  undoLastAnswer: 'algoloop:undo-last-answer',
  addProblems: 'algoloop:add-problems',
  deleteProblem: 'algoloop:delete-problem',
  setReviewStage: 'algoloop:set-review-stage',
  saveSettings: 'algoloop:save-settings',
  resetProgress: 'algoloop:reset-progress',
  openExternal: 'algoloop:open-external'
} as const
