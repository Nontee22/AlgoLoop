import { spawn, spawnSync } from 'node:child_process'
import { mkdir, rm, writeFile } from 'node:fs/promises'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const workspace = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const executableFlag = process.argv.indexOf('--executable')
const packagedExecutable = executableFlag >= 0 ? process.argv[executableFlag + 1] : null
const electron = packagedExecutable
  ? resolve(workspace, packagedExecutable)
  : join(workspace, 'node_modules', 'electron', 'dist', 'electron.exe')
const smokeRoot = join(workspace, '.smoke-runtime')
const dataDirectory = join(smokeRoot, 'cdp-user-data')
const screenshotPath = join(smokeRoot, 'algoloop-home.png')
const port = 9331

await rm(dataDirectory, { recursive: true, force: true })
await mkdir(smokeRoot, { recursive: true })

const child = spawn(
  electron,
  [
    `--remote-debugging-port=${port}`,
    `--user-data-dir=${dataDirectory}`,
    ...(packagedExecutable ? [] : ['.'])
  ],
  { cwd: workspace, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] }
)

let stderr = ''
child.stderr.on('data', (chunk) => (stderr += chunk.toString()))

try {
  const target = await waitForPageTarget(port)
  const socket = new WebSocket(target.webSocketDebuggerUrl)
  await new Promise((resolveOpen, rejectOpen) => {
    socket.addEventListener('open', resolveOpen, { once: true })
    socket.addEventListener('error', rejectOpen, { once: true })
  })

  let commandId = 0
  const pending = new Map()
  socket.addEventListener('message', (event) => {
    const message = JSON.parse(String(event.data))
    if (!message.id || !pending.has(message.id)) return
    const { resolve: resolveCommand, reject } = pending.get(message.id)
    pending.delete(message.id)
    if (message.error) reject(new Error(message.error.message))
    else resolveCommand(message.result)
  })

  const command = (method, params = {}) =>
    new Promise((resolveCommand, reject) => {
      const id = ++commandId
      pending.set(id, { resolve: resolveCommand, reject })
      socket.send(JSON.stringify({ id, method, params }))
    })

  await command('Runtime.enable')
  await command('Page.enable')
  let evaluation
  let result
  const renderDeadline = Date.now() + 10_000
  while (Date.now() < renderDeadline) {
    evaluation = await command('Runtime.evaluate', {
      expression: `({
        title: document.title,
        apiAvailable: typeof window.algoLoop === 'object',
        appMounted: Boolean(document.querySelector('#app .app-shell')),
        studyReady: Boolean(document.querySelector('.study-page')) && !document.body.innerText.includes('正在整理你的学习计划'),
        emptyStateVisible: document.body.innerText.includes('题库还是空的'),
        bodyText: document.body.innerText.slice(0, 300)
      })`,
      returnByValue: true
    })
    result = evaluation.result?.value
    if (result?.appMounted && (result.studyReady || result.bodyText.includes('操作没有完成'))) break
    await new Promise((resolveWait) => setTimeout(resolveWait, 200))
  }
  const screenshot = await command('Page.captureScreenshot', { format: 'png', fromSurface: true })
  await writeFile(screenshotPath, Buffer.from(screenshot.data, 'base64'))
  socket.close()

  if (!result?.apiAvailable || !result?.appMounted || !result?.studyReady) {
    throw new Error(`渲染端冒烟检查失败：${JSON.stringify(result ?? evaluation)}`)
  }
  process.stdout.write(`${JSON.stringify({ ...result, screenshotPath }, null, 2)}\n`)
} catch (error) {
  if (stderr.trim()) process.stderr.write(stderr)
  throw error
} finally {
  if (child.pid) {
    spawnSync('taskkill', ['/PID', String(child.pid), '/T', '/F'], { windowsHide: true, stdio: 'ignore' })
  }
}

async function waitForPageTarget(debugPort) {
  const deadline = Date.now() + 20_000
  while (Date.now() < deadline) {
    try {
      const targets = await fetch(`http://127.0.0.1:${debugPort}/json`).then((response) => response.json())
      const page = targets.find(
        (target) => target.type === 'page' && target.url?.startsWith('file:') && target.webSocketDebuggerUrl
      )
      if (page) return page
    } catch {
      // Electron is still starting.
    }
    await new Promise((resolveWait) => setTimeout(resolveWait, 250))
  }
  throw new Error('等待 Electron 渲染页超时')
}
