import { join, resolve } from 'node:path'

export type DataDirectoryOptions = {
  portableDirectory?: string
  isPackaged: boolean
  sourceDirectory: string
}

export function resolveUserDataOverride(options: DataDirectoryOptions): string | null {
  const portableDirectory = options.portableDirectory?.trim()
  if (portableDirectory) return join(resolve(portableDirectory), 'AlgoLoop-data')
  if (!options.isPackaged) return join(resolve(options.sourceDirectory), 'AlgoLoop-data')
  return null
}
