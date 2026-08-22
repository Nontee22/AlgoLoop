const DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/

export function isBusinessDate(value: unknown): value is string {
  if (typeof value !== 'string') return false
  const match = DATE_PATTERN.exec(value)
  if (!match) return false
  const year = Number(match[1])
  const month = Number(match[2])
  const day = Number(match[3])
  const date = new Date(Date.UTC(year, month - 1, day))
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  )
}

export function addBusinessDays(date: string, days: number): string {
  if (!isBusinessDate(date) || !Number.isInteger(days)) {
    throw new Error('无效的业务日期或天数')
  }
  const [year, month, day] = date.split('-').map(Number) as [number, number, number]
  const result = new Date(Date.UTC(year, month - 1, day + days))
  return [
    result.getUTCFullYear().toString().padStart(4, '0'),
    (result.getUTCMonth() + 1).toString().padStart(2, '0'),
    result.getUTCDate().toString().padStart(2, '0')
  ].join('-')
}

/** Returns the number of calendar days from left to right. */
export function differenceInBusinessDays(left: string, right: string): number {
  if (!isBusinessDate(left) || !isBusinessDate(right)) {
    throw new Error('无效的业务日期')
  }
  const [leftYear, leftMonth, leftDay] = left.split('-').map(Number) as [number, number, number]
  const [rightYear, rightMonth, rightDay] = right.split('-').map(Number) as [number, number, number]
  const leftTime = Date.UTC(leftYear, leftMonth - 1, leftDay)
  const rightTime = Date.UTC(rightYear, rightMonth - 1, rightDay)
  return Math.round((rightTime - leftTime) / 86_400_000)
}

export function localBusinessDate(date: Date): string {
  return [
    date.getFullYear().toString().padStart(4, '0'),
    (date.getMonth() + 1).toString().padStart(2, '0'),
    date.getDate().toString().padStart(2, '0')
  ].join('-')
}

export function compareBusinessDates(left: string, right: string): number {
  if (!isBusinessDate(left) || !isBusinessDate(right)) throw new Error('无效的业务日期')
  return left.localeCompare(right)
}
