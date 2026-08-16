import { describe, expect, it } from 'vitest'
import { parseCsvLine, parseImportText } from '@core/import-parser'
import { normalizeHttpUrl, titleKey } from '@core/normalize'

describe('import parser and normalization', () => {
  it('parses tab-separated and single-column rows', () => {
    const rows = parseImportText('两数之和\thttps://leetcode.cn/problems/two-sum/\n自定义题')
    expect(rows).toHaveLength(2)
    expect(rows[0]).toMatchObject({ title: '两数之和', url: 'https://leetcode.cn/problems/two-sum' })
    expect(rows[1]).toMatchObject({ title: '自定义题', url: null })
  })

  it('attaches a URL placed on the physical line after its title', () => {
    const rows = parseImportText('两数之和\nhttps://example.com/problems/two-sum')
    expect(rows).toHaveLength(1)
    expect(rows[0]).toMatchObject({
      line: 1,
      lineEnd: 2,
      title: '两数之和',
      url: 'https://example.com/problems/two-sum',
      error: null
    })
  })

  it('reconstructs query strings and arbitrary long URL fragments split by hard line breaks', () => {
    const rows = parseImportText(
      '长链接\thttps://example.com/problems/an-extremely-long-problem-address-that-was-broken-by-the-editor/abcde\n' +
        'fghijklmnopqrstuvwxyz?token=first\n' +
        '&page=2\n' +
        '下一题\thttps://example.com/next'
    )
    expect(rows).toHaveLength(2)
    expect(rows[0]).toMatchObject({ line: 1, lineEnd: 3, title: '长链接', error: null })
    expect(rows[0]?.url).toBe(
      'https://example.com/problems/an-extremely-long-problem-address-that-was-broken-by-the-editor/abcdefghijklmnopqrstuvwxyz?token=first&page=2'
    )
    expect(rows[1]).toMatchObject({ line: 4, lineEnd: 4, title: '下一题' })
  })

  it('reconstructs a URL split inside a quoted multiline CSV field', () => {
    const rows = parseImportText('"CSV 题目","https://example.com/a/very/\nlong/path?x=1"')
    expect(rows).toHaveLength(1)
    expect(rows[0]).toMatchObject({
      line: 1,
      lineEnd: 2,
      title: 'CSV 题目',
      url: 'https://example.com/a/very/long/path?x=1',
      error: null
    })
  })

  it('uses a blank line as an explicit boundary after a long URL', () => {
    const rows = parseImportText(
      '题目\thttps://example.com/problems/an-extremely-long-address-that-must-not-eat-the-next-title\n\nStandaloneTitle'
    )
    expect(rows.map((row) => row.title)).toEqual(['题目', 'StandaloneTitle'])
  })

  it('parses quoted CSV including escaped quotes and commas', () => {
    expect(parseCsvLine('"题目, 带逗号","https://example.com/a"')).toEqual([
      '题目, 带逗号',
      'https://example.com/a'
    ])
    expect(parseCsvLine('"say ""hello""",https://example.com')).toEqual([
      'say "hello"',
      'https://example.com'
    ])
  })

  it('marks empty titles, invalid protocols and extra columns invalid', () => {
    const rows = parseImportText('\thttps://example.com\n文件\tfile:///tmp/a\na,b,c')
    expect(rows.map((row) => row.error)).toEqual([
      '题目名称不能为空',
      '链接必须使用 http 或 https 协议',
      '链接必须使用 http 或 https 协议'
    ])
  })

  it('normalizes duplicate keys predictably', () => {
    expect(titleKey('  Two   Sum ')).toBe('two sum')
    expect(normalizeHttpUrl('HTTPS://Example.COM:443/a/#part')).toBe('https://example.com/a')
    expect(normalizeHttpUrl('javascript:alert(1)')).toBeNull()
  })
})
