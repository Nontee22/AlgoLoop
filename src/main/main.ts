import { app, BrowserWindow, dialog } from 'electron'
import { createMainWindow } from './window'
import { registerIpc } from './ipc'
import { AlgoLoopService } from './service'
import { StorageRepository } from './storage/repository'
import { resolveUserDataOverride } from './data-directory'

app.setName('AlgoLoop')
const userDataOverride = resolveUserDataOverride({
  portableDirectory: process.env.PORTABLE_EXECUTABLE_DIR,
  isPackaged: app.isPackaged,
  sourceDirectory: process.cwd()
})
if (userDataOverride) app.setPath('userData', userDataOverride)
const hasLock = app.requestSingleInstanceLock()

if (!hasLock) {
  app.quit()
} else {
  app.on('second-instance', () => {
    const window = BrowserWindow.getAllWindows()[0]
    if (window) {
      if (window.isMinimized()) window.restore()
      window.focus()
    }
  })

  app.whenReady().then(async () => {
    try {
      const repository = new StorageRepository(app.getPath('userData'))
      await repository.initialize()
      registerIpc(new AlgoLoopService(repository))
      createMainWindow()
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error)
      await dialog.showMessageBox({
        type: 'error',
        title: 'AlgoLoop 无法启动',
        message: '无法安全读取本地数据',
        detail: message,
        buttons: ['退出']
      })
      app.quit()
    }

    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) createMainWindow()
    })
  })

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') app.quit()
  })
}
