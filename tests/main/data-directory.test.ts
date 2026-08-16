import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { resolveUserDataOverride } from '../../src/main/data-directory'

describe('user data directory selection', () => {
  it('stores source runtime data inside the project directory', () => {
    expect(
      resolveUserDataOverride({
        isPackaged: false,
        sourceDirectory: 'D:\\Projects\\AlgoLoop'
      })
    ).toBe(resolve('D:\\Projects\\AlgoLoop', 'AlgoLoop-data'))
  })

  it('stores portable runtime data beside the portable executable', () => {
    expect(
      resolveUserDataOverride({
        portableDirectory: 'E:\\Portable\\AlgoLoop',
        isPackaged: true,
        sourceDirectory: 'D:\\Projects\\AlgoLoop'
      })
    ).toBe(resolve('E:\\Portable\\AlgoLoop', 'AlgoLoop-data'))
  })

  it('uses Electron userData for a normal packaged build', () => {
    expect(
      resolveUserDataOverride({
        isPackaged: true,
        sourceDirectory: 'D:\\Projects\\AlgoLoop'
      })
    ).toBeNull()
  })
})
