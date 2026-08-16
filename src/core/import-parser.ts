import type { ParsedImportRow } from '@shared/types'
import { normalizeHttpUrl, normalizeTitle, validateTitle } from './normalize'

export function parseImportText(text: string): ParsedImportRow[] {
  return buildLogicalRecords(text.replace(/^\uFEFF/, '').split(/\r?\n/))
    .map((record) => parseLine(record.value, record.raw, record.line, record.lineEnd))
    .filter((row): row is ParsedImportRow => row !== null)
}

type LogicalRecord = {
  value: string
  raw: string
  line: number
  lineEnd: number
}

function buildLogicalRecords(lines: string[]): LogicalRecord[] {
  const records: LogicalRecord[] = []
  let current: LogicalRecord | null = null

  const flush = (): void => {
    if (current) records.push(current)
    current = null
  }

  lines.forEach((raw, index) => {
    const line = index + 1
    if (!raw.trim()) {
      flush()
      return
    }
    if (!current) {
      current = { value: raw, raw, line, lineEnd: line }
      return
    }

    const merge = mergeSeparator(current.value, raw)
    if (merge === null) {
      flush()
      current = { value: raw, raw, line, lineEnd: line }
      return
    }

    current.value += merge + compactWrappedUrlPart(raw)
    current.raw += `\n${raw}`
    current.lineEnd = line
  })
  flush()
  return records
}

function mergeSeparator(current: string, next: string): '' | '\t' | null {
  const nextTrimmed = next.trim()
  if (hasOpenCsvQuote(current)) return ''

  const fields = current.includes('\t') ? current.split('\t') : parseCsvLine(current)
  const currentTitle = normalizeTitle(fields[0] ?? '')
  const currentUrl = compactWrappedUrl(fields[1] ?? '')

  if (fields.length === 1 && currentTitle && startsWithHttpUrl(nextTrimmed)) return '\t'
  if (!startsWithHttpUrl(currentUrl)) return null
  if (isDefiniteNewRecord(next)) return null
  return isLikelyUrlContinuation(currentUrl, next) ? '' : null
}

function isDefiniteNewRecord(value: string): boolean {
  if (value.includes('\t')) return true
  const fields = parseCsvLine(value)
  if (fields.length <= 1) return false
  if (fields.length > 2) return true
  const first = (fields[0] ?? '').trim()
  const second = (fields[1] ?? '').trim()
  return !startsWithHttpUrl(first) && /^(?:https?|file|javascript|data):/i.test(second)
}

function isLikelyUrlContinuation(currentUrl: string, next: string): boolean {
  const trimmed = next.trim()
  if (!trimmed || startsWithHttpUrl(trimmed)) return false
  if (/[^\x00-\x7F]/.test(trimmed)) return false
  if (/\s/.test(trimmed)) return false
  if (!/^[A-Za-z0-9\-._~%!$&'()*+,;=:@/?#]+$/.test(trimmed)) return false
  if (/^[/?.#&=%_~:+-]/.test(trimmed)) return true
  if (/[/?#&=%]/.test(trimmed)) return true
  if (/[/?.#&=%_~:+-]$/.test(currentUrl)) return true
  if (/^\s+/.test(next)) return true
  return currentUrl.length >= 60
}

function hasOpenCsvQuote(value: string): boolean {
  let quoted = false
  for (let index = 0; index < value.length; index += 1) {
    if (value[index] !== '"') continue
    if (quoted && value[index + 1] === '"') index += 1
    else quoted = !quoted
  }
  return quoted
}

function startsWithHttpUrl(value: string): boolean {
  return /^https?:\/\//i.test(value.trim())
}

function compactWrappedUrl(value: string): string {
  const trimmed = value.trim()
  return startsWithHttpUrl(trimmed.replace(/\s+/g, '')) ? trimmed.replace(/\s+/g, '') : trimmed
}

function compactWrappedUrlPart(value: string): string {
  return value.replace(/\s+/g, '')
}

function parseLine(value: string, raw: string, line: number, lineEnd: number): ParsedImportRow | null {
  if (!value.trim()) return null
  const fields = value.includes('\t') ? value.split('\t') : parseCsvLine(value)
  const title = normalizeTitle(fields[0] ?? '')
  const rawUrl = compactWrappedUrl(fields[1] ?? '')
  const titleError = validateTitle(title)
  const url = rawUrl ? normalizeHttpUrl(rawUrl) : null
  let error = titleError
  if (!error && rawUrl && !url) error = '链接必须使用 http 或 https 协议'
  if (!error && fields.length > 2 && fields.slice(2).some((field) => field.trim())) {
    error = '每行最多包含题目名称和链接两列'
  }
  return { line, lineEnd, raw, title, url, error }
}

export function parseCsvLine(line: string): string[] {
  const fields: string[] = []
  let field = ''
  let quoted = false
  for (let index = 0; index < line.length; index += 1) {
    const character = line[index]
    if (character === '"') {
      if (quoted && line[index + 1] === '"') {
        field += '"'
        index += 1
      } else {
        quoted = !quoted
      }
    } else if (character === ',' && !quoted) {
      fields.push(field)
      field = ''
    } else {
      field += character
    }
  }
  fields.push(field)
  return fields
}
