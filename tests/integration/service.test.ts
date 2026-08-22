import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { AlgoLoopService } from '../../src/main/service'
import { StorageRepository } from '../../src/main/storage/repository'

const directories: string[] = []

async function createService(date: Date): Promise<{ service: AlgoLoopService; repository: StorageRepository }> {
  const directory = await mkdtemp(join(tmpdir(), 'algoloop-service-'))
  directories.push(directory)
  const repository = new StorageRepository(directory)
  await repository.initialize()
  const clock = { now: () => new Date(date) }
  return { service: new AlgoLoopService(repository, clock), repository }
}

afterEach(async () => {
  await Promise.all(directories.splice(0).map((directory) => rm(directory, { recursive: true, force: true })))
})

describe('AlgoLoopService integration', () => {
  it('keeps preview read-only and locks an idempotent session snapshot', async () => {
    const { service } = await createService(new Date(2026, 7, 15, 9))
    await service.addProblems({ text: 'A\nB\nC\nD' })
    const preview = await service.previewTodayTasks()
    expect(preview.started).toBe(false)
    expect((await service.getState()).dailyLogs).toEqual({})

    const started = await service.startTodaySession()
    await service.addProblems({ text: 'E' })
    const startedAgain = await service.startTodaySession()
    expect(startedAgain.tasks.map((task) => task.taskId)).toEqual(started.tasks.map((task) => task.taskId))
    expect(startedAgain.totalCount).toBe(3)
  })

  it('catches up missed days and preserves import order for new tasks', async () => {
    const directory = await mkdtemp(join(tmpdir(), 'algoloop-service-'))
    directories.push(directory)
    const repository = new StorageRepository(directory)
    await repository.initialize()
    let current = new Date(2026, 7, 15, 9)
    const service = new AlgoLoopService(repository, { now: () => new Date(current) })

    await service.addProblems({ text: 'A\nB\nC\nD\nE\nF\nG' })
    const firstDay = await service.startTodaySession()
    expect(firstDay.tasks.map((task) => task.problem.title)).toEqual(['A', 'B', 'C'])

    current = new Date(2026, 7, 17, 9)
    const afterMissedDay = await service.previewTodayTasks()
    expect(afterMissedDay.tasks.map((task) => [task.problem.title, task.kind])).toEqual([
      ['A', 'carryover'],
      ['B', 'carryover'],
      ['C', 'carryover'],
      ['D', 'new'],
      ['E', 'new'],
      ['F', 'new'],
      ['G', 'new']
    ])
  })

  it('updates task and progress together, is idempotent, and can undo', async () => {
    const { service } = await createService(new Date(2026, 7, 15, 9))
    await service.addProblems({ text: 'A' })
    const started = await service.startTodaySession()
    const taskId = started.tasks[0]!.taskId

    const answered = await service.answerTask(taskId, 'known')
    expect(answered.completed).toBe(true)
    expect((await service.getState()).progress[started.tasks[0]!.problemId]?.stage).toBe(1)

    await service.answerTask(taskId, 'known')
    expect((await service.getState()).progress[started.tasks[0]!.problemId]?.stage).toBe(1)

    const undone = await service.undoLastAnswer(taskId)
    expect(undone.completed).toBe(false)
    expect((await service.getState()).progress[started.tasks[0]!.problemId]).toBeUndefined()
  })

  it('classifies added, duplicate and invalid import rows', async () => {
    const { service } = await createService(new Date(2026, 7, 15, 9))
    await service.addProblems({ text: 'Two Sum\thttps://example.com/two-sum' })
    const result = await service.addProblems({
      text: 'Another title\thttps://example.com/two-sum\nTwo Sum\nBad\tfile:///bad\nFresh'
    })
    expect(result.added.map((item) => item.title)).toEqual(['Fresh'])
    expect(result.duplicates).toHaveLength(2)
    expect(result.invalid).toHaveLength(1)
  })

  it('reset keeps the library but clears progress and task assignment history', async () => {
    const { service } = await createService(new Date(2026, 7, 15, 9))
    await service.addProblems({ text: 'A\nB' })
    await service.startTodaySession()
    await service.resetProgress()
    const state = await service.getState()
    expect(state.problems).toHaveLength(2)
    expect(state.dailyLogs).toEqual({})
    expect(Object.values(state.progress)).toHaveLength(2)
    expect((await service.previewTodayTasks()).totalCount).toBe(2)
  })
})
