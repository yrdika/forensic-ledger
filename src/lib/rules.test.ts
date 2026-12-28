import { describe, expect, it } from 'vitest'
import { DEFAULT_RULE_CONFIG, type Transaction } from '../types'
import {
  detectDuplicates,
  detectOutliers,
  detectRoundNumbers,
  detectThresholdSplits,
  detectWeekendAfterHours,
} from './rules'

function txn(partial: Partial<Transaction> & Pick<Transaction, 'id' | 'amount' | 'vendor'>): Transaction {
  return {
    rowIndex: 0,
    date: new Date(2025, 10, 4, 11, 0),
    dateRaw: '2025-11-04 11:00',
    hasTime: true,
    account: 'Expenses',
    invoiceId: partial.id,
    description: '',
    approver: 'A. Chen',
    ...partial,
  }
}

describe('threshold splitting', () => {
  it('flags same-vendor clusters just under the approval limit whose sum exceeds it', () => {
    const rows = [
      txn({ id: 'a', amount: 9200, vendor: 'Helios', date: new Date(2025, 10, 3, 10, 0) }),
      txn({ id: 'b', amount: 9400, vendor: 'Helios', date: new Date(2025, 10, 5, 10, 0) }),
      txn({ id: 'c', amount: 8800, vendor: 'Helios', date: new Date(2025, 10, 6, 10, 0) }),
      txn({ id: 'd', amount: 1200, vendor: 'Other', date: new Date(2025, 10, 4, 10, 0) }),
    ]
    const flags = detectThresholdSplits(rows, DEFAULT_RULE_CONFIG)
    expect(flags.map((flag) => flag.transactionId).sort()).toEqual(['a', 'b', 'c'])
    expect(flags.every((flag) => flag.ruleId === 'threshold_split')).toBe(true)
  })

  it('ignores payments outside the window or above the limit', () => {
    const rows = [
      txn({ id: 'a', amount: 9200, vendor: 'Helios', date: new Date(2025, 10, 1, 10, 0) }),
      txn({ id: 'b', amount: 9400, vendor: 'Helios', date: new Date(2025, 10, 20, 10, 0) }),
      txn({ id: 'c', amount: 12000, vendor: 'Helios', date: new Date(2025, 10, 2, 10, 0) }),
    ]
    expect(detectThresholdSplits(rows, DEFAULT_RULE_CONFIG)).toHaveLength(0)
  })

  it('does not flag a single under-threshold payment', () => {
    const rows = [txn({ id: 'a', amount: 9900, vendor: 'Helios' })]
    expect(detectThresholdSplits(rows, DEFAULT_RULE_CONFIG)).toHaveLength(0)
  })
})

describe('duplicates', () => {
  it('flags duplicate invoice reference IDs', () => {
    const rows = [
      txn({ id: 'a', amount: 100, vendor: 'Acme', invoiceId: 'INV-9' }),
      txn({ id: 'b', amount: 250, vendor: 'Beta', invoiceId: 'inv-9' }),
    ]
    const flags = detectDuplicates(rows, DEFAULT_RULE_CONFIG)
    expect(flags).toHaveLength(2)
    expect(flags[0]?.severity).toBe('critical')
  })

  it('flags identical vendor and amount inside the rolling window', () => {
    const rows = [
      txn({
        id: 'a',
        amount: 1760,
        vendor: 'Harbor',
        invoiceId: 'A1',
        date: new Date(2025, 9, 8, 10, 0),
      }),
      txn({
        id: 'b',
        amount: 1760,
        vendor: 'Harbor',
        invoiceId: 'A2',
        date: new Date(2025, 9, 12, 10, 0),
      }),
    ]
    const flags = detectDuplicates(rows, DEFAULT_RULE_CONFIG)
    expect(flags.map((flag) => flag.transactionId).sort()).toEqual(['a', 'b'])
  })

  it('does not flag the same amount outside the window', () => {
    const rows = [
      txn({
        id: 'a',
        amount: 1760,
        vendor: 'Harbor',
        invoiceId: 'A1',
        date: new Date(2025, 8, 1, 10, 0),
      }),
      txn({
        id: 'b',
        amount: 1760,
        vendor: 'Harbor',
        invoiceId: 'A2',
        date: new Date(2025, 10, 1, 10, 0),
      }),
    ]
    expect(detectDuplicates(rows, DEFAULT_RULE_CONFIG)).toHaveLength(0)
  })
})

describe('round numbers, timing, and outliers', () => {
  it('flags exact multiples of the round-number unit above the floor', () => {
    const rows = [
      txn({ id: 'a', amount: 5000, vendor: 'Counsel' }),
      txn({ id: 'b', amount: 5123.45, vendor: 'Counsel' }),
      txn({ id: 'c', amount: 500, vendor: 'Counsel' }),
    ]
    const flags = detectRoundNumbers(rows, DEFAULT_RULE_CONFIG)
    expect(flags.map((flag) => flag.transactionId)).toEqual(['a'])
  })

  it('flags weekend and after-hours postings', () => {
    const rows = [
      txn({
        id: 'sat',
        amount: 200,
        vendor: 'Acme',
        date: new Date(2025, 10, 8, 11, 0),
        hasTime: true,
      }),
      txn({
        id: 'late',
        amount: 200,
        vendor: 'Acme',
        date: new Date(2025, 10, 4, 21, 15),
        hasTime: true,
      }),
      txn({
        id: 'ok',
        amount: 200,
        vendor: 'Acme',
        date: new Date(2025, 10, 4, 11, 0),
        hasTime: true,
      }),
    ]
    const flags = detectWeekendAfterHours(rows, DEFAULT_RULE_CONFIG)
    expect(flags.map((flag) => flag.transactionId).sort()).toEqual(['late', 'sat'])
  })

  it('flags a high-side vendor outlier and leaves a tight cluster alone', () => {
    const tight = Array.from({ length: 12 }, (_, index) =>
      txn({
        id: `n${index}`,
        amount: 1000 + index * 8,
        vendor: 'Stable Co',
        account: 'MRO',
      }),
    )
    const outlier = txn({ id: 'spike', amount: 28000, vendor: 'Stable Co', account: 'MRO' })
    const flags = detectOutliers([...tight, outlier], DEFAULT_RULE_CONFIG)
    expect(flags.some((flag) => flag.transactionId === 'spike')).toBe(true)
    expect(flags.filter((flag) => flag.transactionId !== 'spike')).toHaveLength(0)
  })

  it('does not treat ordinary right-skewed spend as an outlier flood', () => {
    const rows = Array.from({ length: 20 }, (_, index) =>
      txn({
        id: `u${index}`,
        amount: 200 * 1.18 ** index,
        vendor: 'Skewed Co',
        account: 'Materials',
      }),
    )
    expect(detectOutliers(rows, DEFAULT_RULE_CONFIG).length).toBeLessThan(3)
  })
})
