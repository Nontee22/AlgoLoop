import { TITLE_MAX_LENGTH } from './constants'

export function normalizeTitle(value: string): string {
  return value.normalize('NFKC').trim().replace(/\s+/g, ' ')
}

export function titleKey(value: string): string {
  return normalizeTitle(value).toLocaleLowerCase()
}

export function normalizeHttpUrl(value: string): string | null {
  const input = value.trim()
  if (!input) return null
  try {
    const url = new URL(input)
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return null
    url.hash = ''
    url.hostname = url.hostname.toLowerCase()
    if ((url.protocol === 'http:' && url.port === '80') || (url.protocol === 'https:' && url.port === '443')) {
      url.port = ''
    }
    if (url.pathname !== '/') url.pathname = url.pathname.replace(/\/+$/, '') || '/'
    return url.toString()
  } catch {
    return null
  }
}

export function urlKey(value: string): string | null {
  return normalizeHttpUrl(value)
}

export function validateTitle(value: string): string | null {
  const title = normalizeTitle(value)
  if (!title) return '题目名称不能为空'
  if (title.length > TITLE_MAX_LENGTH) return `题目名称不能超过 ${TITLE_MAX_LENGTH} 个字符`
  return null
}
