import { describe, expect, it } from 'vitest'
import { buildVendorRisk, scoreVendorRisk } from './risk'
import type { Flag, Transaction } from '../types'

function txn(id: string, vendor: string, amount: number): Transaction {
  return {
    id,
    rowIndex: 0,
    date: new Date(2025, 0, 6, 10, 0),
    dateRaw: '2025-01-06',
    hasTime: false,
    amount,
    vendor,
    account: 'Expenses',
    invoiceId: id,
    description: '',
    approver: '',
  }
}

describe('vendor risk scoring', () => {
  it('stays inside 0–100 and rises with exposure, rules, and concentration', () => {
    const low = scoreVendorRisk(1000, 100000, 0, 0, [])
    const high = scoreVendorRisk(20000, 100000, 18000, 8, [
      'threshold_split',
      'duplicate',
      'round_number',
      'statistical_outlier',
    ])
    expect(low).toBeGreaterThanOrEqual(0)
    expect(high).toBeLessThanOrEqual(100)
    expect(high).toBeGreaterThan(low)
    expect(high).toBeGreaterThanOrEqual(75)
  })

  it('ranks a heavily flagged concentrated vendor above a clean vendor', () => {
    const transactions = [
      txn('1', 'Risky LLC', 9000),
      txn('2', 'Risky LLC', 9100),
      txn('3', 'Clean Co', 400),
      txn('4', 'Clean Co', 420),
    ]
    const flags: Flag[] = [
      {
        id: 'f1',
        transactionId: '1',
        ruleId: 'threshold_split',
        severity: 'high',
        title: 'split',
        detail: 'split',
        relatedTransactionIds: ['1', '2'],
        exposure: 9000,
      },
      {
        id: 'f2',
        transactionId: '2',
        ruleId: 'duplicate',
        severity: 'high',
        title: 'dup',
        detail: 'dup',
        relatedTransactionIds: ['2'],
        exposure: 9100,
      },
    ]
    const ranked = buildVendorRisk(transactions, flags)
    expect(ranked[0]?.vendor).toBe('Risky LLC')
    expect(ranked[0]?.riskScore).toBeGreaterThan(ranked[1]?.riskScore ?? 0)
    expect(ranked[0]?.triggeredRules).toEqual(expect.arrayContaining(['threshold_split', 'duplicate']))
  })
})
