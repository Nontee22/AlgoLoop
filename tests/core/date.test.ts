import { describe, expect, it } from 'vitest'
import { addBusinessDays, differenceInBusinessDays, isBusinessDate, localBusinessDate } from '@core/date'

describe('business date helpers', () => {
  it('crosses months and years without using 24-hour arithmetic', () => {
    expect(addBusinessDays('2026-01-31', 1)).toBe('2026-02-01')
    expect(addBusinessDays('2026-12-31', 1)).toBe('2027-01-01')
  })

  it('handles leap years', () => {
    expect(addBusinessDays('2024-02-28', 1)).toBe('2024-02-29')
    expect(addBusinessDays('2024-02-29', 1)).toBe('2024-03-01')
    expect(addBusinessDays('2025-02-28', 1)).toBe('2025-03-01')
  })

  it('rejects impossible dates', () => {
    expect(isBusinessDate('2026-02-29')).toBe(false)
    expect(isBusinessDate('2026-13-01')).toBe(false)
    expect(isBusinessDate('15/08/2026')).toBe(false)
  })

  it('uses local calendar fields for the business date', () => {
    expect(localBusinessDate(new Date(2026, 7, 15, 23, 59))).toBe('2026-08-15')
  })

  it('calculates elapsed calendar days across a missed login', () => {
    expect(differenceInBusinessDays('2026-08-15', '2026-08-17')).toBe(2)
    expect(differenceInBusinessDays('2026-08-17', '2026-08-15')).toBe(-2)
  })
})
