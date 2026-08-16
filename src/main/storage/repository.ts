import { constants } from 'node:fs'
import { access, copyFile, mkdir, open, readFile, rename } from 'node:fs/promises'
import { join } from 'node:path'
import type { AppState } from '@shared/types'
import { createInitialState } from '@shared/types'
import { validateState } from './schema'

export class StorageRecoveryError extends Error {
  constructor(message: string, options?: ErrorOptions) {
    super(message, options)
    this.name = 'StorageRecoveryError'
  }
}

export class StorageRepository {
  readonly dataDirectory: string
  readonly statePath: string
  readonly backupPath: string
  readonly temporaryPath: string
  recoveredFromBackup = false
  private queue: Promise<unknown> = Promise.resolve()

  constructor(userDataDirectory: string) {
    this.dataDirectory = join(userDataDirectory, 'v4')
    this.statePath = join(this.dataDirectory, 'state.json')
    this.backupPath = join(this.dataDirectory, 'state.json.bak')
    this.temporaryPath = join(this.dataDirectory, 'state.json.tmp')
  }

  async initialize(): Promise<AppState> {
    return this.enqueue(async () => {
      await mkdir(this.dataDirectory, { recursive: true })
      const primary = await this.tryRead(this.statePath)
      if (primary) return primary

      const primaryExists = await exists(this.statePath)
      const backup = await this.tryRead(this.backupPath)
      if (backup) {
        this.recoveredFromBackup = primaryExists
        await this.writeAtomic(backup)
        return structuredClone(backup)
      }

      if (primaryExists || (await exists(this.backupPath))) {
        throw new StorageRecoveryError(
          `状态文件和备份均无法读取。请先备份目录后再处理：${this.dataDirectory}`
        )
      }

      const initial = createInitialState()
      await this.writeAtomic(initial)
      return structuredClone(initial)
    })
  }

  async read(): Promise<AppState> {
    return this.enqueue(async () => {
      const state = await this.readRequired()
      return structuredClone(state)
    })
  }

  async transaction<T>(mutator: (draft: AppState) => T | Promise<T>): Promise<{
    before: AppState
    state: AppState
    result: T
  }> {
    return this.enqueue(async () => {
      const current = await this.readRequired()
      const before = structuredClone(current)
      const draft = structuredClone(current)
      const result = await mutator(draft)
      const validated = validateState(draft)
      await this.writeAtomic(validated)
      return { before, state: structuredClone(validated), result }
    })
  }

  async replaceState(state: AppState): Promise<AppState> {
    return this.enqueue(async () => {
      const validated = validateState(structuredClone(state))
      await this.writeAtomic(validated)
      return structuredClone(validated)
    })
  }

  private async readRequired(): Promise<AppState> {
    const state = await this.tryRead(this.statePath)
    if (state) return state
    const backup = await this.tryRead(this.backupPath)
    if (!backup) {
      throw new StorageRecoveryError(`无法读取状态文件或备份：${this.dataDirectory}`)
    }
    this.recoveredFromBackup = true
    await this.writeAtomic(backup)
    return backup
  }

  private async tryRead(path: string): Promise<AppState | null> {
    try {
      const content = await readFile(path, 'utf8')
      return validateState(JSON.parse(content) as unknown)
    } catch {
      return null
    }
  }

  private async writeAtomic(state: AppState): Promise<void> {
    const content = `${JSON.stringify(state, null, 2)}\n`
    const handle = await open(this.temporaryPath, 'w')
    try {
      await handle.writeFile(content, 'utf8')
      await handle.sync()
    } finally {
      await handle.close()
    }
    await rename(this.temporaryPath, this.statePath)
    await copyFile(this.statePath, this.backupPath)
  }

  private enqueue<T>(operation: () => Promise<T>): Promise<T> {
    const next = this.queue.then(operation, operation)
    this.queue = next.then(
      () => undefined,
      () => undefined
    )
    return next
  }
}

async function exists(path: string): Promise<boolean> {
  try {
    await access(path, constants.F_OK)
    return true
  } catch {
    return false
  }
}
