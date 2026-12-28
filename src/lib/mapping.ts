import type { ColumnMapping, ColumnRole, ParsedTable, Transaction } from '../types'
import { COLUMN_ROLES } from '../types'
import { parseAmount, parseDate } from './parse'

const ALIASES: Record<ColumnRole, string[]> = {
  date: [
    'date',
    'txn date',
    'transaction date',
    'posting date',
    'posted',
    'posted date',
    'invoice date',
    'entry date',
    'gl date',
    'payment date',
    'doc date',
  ],
  amount: [
    'amount',
    'amt',
    'value',
    'total',
    'invoice amount',
    'payment amount',
    'net amount',
    'gross amount',
    'usd',
    'debit',
    'line amount',
  ],
  vendor: [
    'vendor',
    'supplier',
    'counterparty',
    'payee',
    'merchant',
    'vendor name',
    'supplier name',
    'party',
    'beneficiary',
  ],
  account: [
    'account',
    'category',
    'gl account',
    'account name',
    'ledger account',
    'cost center',
    'expense category',
    'gl',
  ],
  invoiceId: [
    'invoice',
    'invoice id',
    'invoice number',
    'invoice no',
    'ref',
    'reference',
    'ref id',
    'document',
    'doc id',
    'po number',
    'check number',
    'voucher',
  ],
  description: ['description', 'memo', 'narrative', 'details', 'line description', 'particulars', 'comment'],
  approver: ['approver', 'user', 'posted by', 'employee', 'prepared by', 'entered by', 'created by', 'clerk'],
}

function normalizeHeader(header: string): string {
  return header.trim().toLowerCase().replace(/[_-]+/g, ' ').replace(/\s+/g, ' ')
}

function scoreHeader(header: string, role: ColumnRole): number {
  const normalized = normalizeHeader(header)
  const aliases = ALIASES[role]
  if (aliases.includes(normalized)) return 100
  for (const alias of aliases) {
    if (normalized === alias) return 100
    if (normalized.includes(alias) || alias.includes(normalized)) return 70
  }
  return 0
}

export function emptyMapping(): ColumnMapping {
  return {
    date: null,
    amount: null,
    vendor: null,
    account: null,
    invoiceId: null,
    description: null,
    approver: null,
  }
}

export function autoMapColumns(headers: string[]): ColumnMapping {
  const mapping = emptyMapping()
  const used = new Set<string>()

  for (const role of COLUMN_ROLES) {
    let bestHeader: string | null = null
    let bestScore = 0
    for (const header of headers) {
      if (used.has(header)) continue
      const score = scoreHeader(header, role)
      if (score > bestScore) {
        bestScore = score
        bestHeader = header
      }
    }
    if (bestHeader && bestScore >= 70) {
      mapping[role] = bestHeader
      used.add(bestHeader)
    }
  }

  return mapping
}

export function mappingIsReady(mapping: ColumnMapping): boolean {
  return Boolean(mapping.date && mapping.amount && mapping.vendor)
}

function cell(row: string[], headers: string[], column: string | null): string {
  if (!column) return ''
  const index = headers.indexOf(column)
  if (index < 0) return ''
  return row[index] ?? ''
}

export function materializeTransactions(
  table: ParsedTable,
  mapping: ColumnMapping,
  datasetKey: string,
): Transaction[] {
  const transactions: Transaction[] = []
  table.rows.forEach((row, rowIndex) => {
    const amountRaw = cell(row, table.headers, mapping.amount)
    const amount = parseAmount(amountRaw)
    if (amount === null) return
    const dateRaw = cell(row, table.headers, mapping.date)
    const parsedDate = parseDate(dateRaw)
    const vendor = cell(row, table.headers, mapping.vendor) || 'Unknown Vendor'
    const invoiceId = cell(row, table.headers, mapping.invoiceId)
    transactions.push({
      id: `${datasetKey}:${rowIndex}`,
      rowIndex,
      date: parsedDate.date,
      dateRaw,
      hasTime: parsedDate.hasTime,
      amount,
      vendor,
      account: cell(row, table.headers, mapping.account) || 'Unassigned',
      invoiceId,
      description: cell(row, table.headers, mapping.description),
      approver: cell(row, table.headers, mapping.approver),
    })
  })
  return transactions
}

export function hashLedger(name: string, table: ParsedTable): string {
  const basis = `${name}|${table.headers.join(',')}|${table.rows.length}|${table.rows[0]?.join(',') ?? ''}|${table.rows.at(-1)?.join(',') ?? ''}`
  let hash = 2166136261
  for (let i = 0; i < basis.length; i += 1) {
    hash ^= basis.charCodeAt(i)
    hash = Math.imul(hash, 16777619)
  }
  return `ledger-${(hash >>> 0).toString(16)}`
}
