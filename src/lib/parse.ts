import type { ParsedTable } from '../types'

export function detectDelimiter(text: string): ',' | '\t' | ';' {
  const sample = text
    .split(/\r?\n/)
    .filter((line) => line.trim().length > 0)
    .slice(0, 8)
    .join('\n')
  const counts = {
    '\t': (sample.match(/\t/g) ?? []).length,
    ',': (sample.match(/,/g) ?? []).length,
    ';': (sample.match(/;/g) ?? []).length,
  }
  if (counts['\t'] > counts[','] && counts['\t'] > counts[';']) return '\t'
  if (counts[';'] > counts[',']) return ';'
  return ','
}

function parseRows(text: string, delimiter: string): string[][] {
  const rows: string[][] = []
  let current: string[] = []
  let field = ''
  let inQuotes = false

  const pushField = () => {
    current.push(field)
    field = ''
  }

  const pushRow = () => {
    if (current.length === 1 && current[0] === '' && rows.length > 0) {
      current = []
      return
    }
    rows.push(current)
    current = []
  }

  for (let i = 0; i < text.length; i += 1) {
    const char = text[i] ?? ''
    const next = text[i + 1]
    if (inQuotes) {
      if (char === '"') {
        if (next === '"') {
          field += '"'
          i += 1
        } else {
          inQuotes = false
        }
      } else {
        field += char
      }
      continue
    }
    if (char === '"') {
      inQuotes = true
      continue
    }
    if (char === delimiter) {
      pushField()
      continue
    }
    if (char === '\n') {
      pushField()
      pushRow()
      continue
    }
    if (char === '\r') {
      continue
    }
    field += char
  }

  if (field.length > 0 || current.length > 0) {
    pushField()
    pushRow()
  }

  return rows.filter((row) => row.some((cell) => cell.trim().length > 0))
}

export function parseDelimited(text: string): ParsedTable {
  const delimiter = detectDelimiter(text)
  const rows = parseRows(text.replace(/^\uFEFF/, ''), delimiter)
  if (rows.length === 0) {
    return { headers: [], rows: [], delimiter }
  }
  const headers = (rows[0] ?? []).map((header, index) => {
    const trimmed = header.trim()
    return trimmed.length > 0 ? trimmed : `Column ${index + 1}`
  })
  const body = rows.slice(1).map((row) => {
    const padded = [...row]
    while (padded.length < headers.length) padded.push('')
    return padded.slice(0, headers.length).map((cell) => cell.trim())
  })
  return { headers, rows: body, delimiter }
}

export function parseAmount(raw: string): number | null {
  const trimmed = raw.trim()
  if (!trimmed) return null
  const negative = /^\(.*\)$/.test(trimmed) || trimmed.startsWith('-')
  const cleaned = trimmed.replace(/[,$£€\s]/g, '').replace(/[()]/g, '').replace(/^-/, '')
  if (!cleaned || !/^\d*\.?\d+$/.test(cleaned)) return null
  const value = Number(cleaned)
  if (!Number.isFinite(value)) return null
  return negative ? -value : value
}

export function parseDate(raw: string): { date: Date | null; hasTime: boolean } {
  const trimmed = raw.trim()
  if (!trimmed) return { date: null, hasTime: false }

  const iso = trimmed.match(
    /^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{1,2}):(\d{2})(?::(\d{2}))?)?$/,
  )
  if (iso) {
    const date = new Date(
      Number(iso[1]),
      Number(iso[2]) - 1,
      Number(iso[3]),
      Number(iso[4] ?? 0),
      Number(iso[5] ?? 0),
      Number(iso[6] ?? 0),
    )
    return { date: Number.isNaN(date.getTime()) ? null : date, hasTime: Boolean(iso[4]) }
  }

  const us = trimmed.match(
    /^(\d{1,2})\/(\d{1,2})\/(\d{2,4})(?:[ T](\d{1,2}):(\d{2})(?::(\d{2}))?\s*(AM|PM)?)?$/i,
  )
  if (us) {
    let year = Number(us[3])
    if (year < 100) year += 2000
    let hour = Number(us[4] ?? 0)
    const meridiem = us[7]?.toUpperCase()
    if (meridiem === 'PM' && hour < 12) hour += 12
    if (meridiem === 'AM' && hour === 12) hour = 0
    const date = new Date(year, Number(us[1]) - 1, Number(us[2]), hour, Number(us[5] ?? 0), Number(us[6] ?? 0))
    return { date: Number.isNaN(date.getTime()) ? null : date, hasTime: Boolean(us[4]) }
  }

  const fallback = new Date(trimmed)
  if (!Number.isNaN(fallback.getTime())) {
    const hasTime = /\d{1,2}:\d{2}/.test(trimmed)
    return { date: fallback, hasTime }
  }
  return { date: null, hasTime: false }
}

export function tableToCsv(headers: string[], rows: string[][]): string {
  const escape = (value: string) => {
    if (/[",\n]/.test(value)) return `"${value.replace(/"/g, '""')}"`
    return value
  }
  return [headers.map(escape).join(','), ...rows.map((row) => row.map(escape).join(','))].join('\n')
}
