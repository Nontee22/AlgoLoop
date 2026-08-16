import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { StorageRepository, StorageRecoveryError } from '../../src/main/storage/repository'

const directories: string[] = []

async function temporaryDirectory(): Promise<string> {
  const directory = await mkdtemp(join(tmpdir(), 'algoloop-test-'))
  directories.push(directory)
  return directory
}

afterEach(async () => {
  await Promise.all(directories.splice(0).map((directory) => rm(directory, { recursive: true, force: true })))
})

describe('StorageRepository', () => {
  it('creates a versioned state and matching backup', async () => {
    const repository = new StorageRepository(await temporaryDirectory())
    const state = await repository.initialize()
    expect(state.schemaVersion).toBe(1)
    expect(JSON.parse(await readFile(repository.statePath, 'utf8'))).toEqual(state)
    expect(await readFile(repository.backupPath, 'utf8')).toBe(await readFile(repository.statePath, 'utf8'))
  })

  it('writes a transaction atomically and keeps it after restart', async () => {
    const directory = await temporaryDirectory()
    const repository = new StorageRepository(directory)
    await repository.initialize()
    await repository.transaction((state) => {
      state.problems.push({
        id: 'p1',
        title: 'Two Sum',
        url: 'https://example.com/two-sum',
        createdAt: '2026-08-15T00:00:00.000Z',
        updatedAt: '2026-08-15T00:00:00.000Z'
      })
    })
    const restarted = new StorageRepository(directory)
    const state = await restarted.initialize()
    expect(state.problems[0]?.title).toBe('Two Sum')
  })

  it('recovers a corrupted primary file from backup', async () => {
    const directory = await temporaryDirectory()
    const repository = new StorageRepository(directory)
    await repository.initialize()
    await writeFile(repository.statePath, '{broken', 'utf8')

    const restarted = new StorageRepository(directory)
    const state = await restarted.initialize()
    expect(state.schemaVersion).toBe(1)
    expect(restarted.recoveredFromBackup).toBe(true)
    const restoredContent = await readFile(restarted.statePath, 'utf8')
    expect(() => JSON.parse(restoredContent)).not.toThrow()
  })

  it('surfaces a recovery error when both files are corrupted', async () => {
    const directory = await temporaryDirectory()
    const repository = new StorageRepository(directory)
    await repository.initialize()
    await writeFile(repository.statePath, '{broken', 'utf8')
    await writeFile(repository.backupPath, '{also-broken', 'utf8')
    await expect(new StorageRepository(directory).initialize()).rejects.toBeInstanceOf(StorageRecoveryError)
  })
})
