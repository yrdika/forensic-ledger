import { describe, expect, it } from 'vitest'
import { analyzeLedger } from '../lib/analyze'
import { autoMapColumns, materializeTransactions } from '../lib/mapping'
import { DEFAULT_RULE_CONFIG } from '../types'
import { generateSampleTable } from './samples'

function load(id: 'apex' | 'meridian' | 'clean') {
  const table = generateSampleTable(id)
  const mapping = autoMapColumns(table.headers)
  const transactions = materializeTransactions(table, mapping, id)
  return { table, transactions, analysis: analyzeLedger(transactions, DEFAULT_RULE_CONFIG) }
}

describe('built-in sample ledgers', () => {
  it('generates deterministic populations of the advertised size', () => {
    const apex = load('apex')
    const meridian = load('meridian')
    const clean = load('clean')
    expect(apex.transactions.length).toBeGreaterThanOrEqual(1150)
    expect(apex.transactions.length).toBeLessThanOrEqual(1300)
    expect(meridian.transactions.length).toBeGreaterThanOrEqual(750)
    expect(meridian.transactions.length).toBeLessThanOrEqual(900)
    expect(clean.transactions).toHaveLength(1000)
    expect(generateSampleTable('apex').rows).toEqual(generateSampleTable('apex').rows)
  })

  it('makes Apex nonconforming and the clean baseline conforming under Benford', () => {
    const apex = load('apex')
    const clean = load('clean')
    expect(apex.analysis.benfordFirst.mad).toBeGreaterThan(clean.analysis.benfordFirst.mad)
    expect(apex.analysis.benfordFirst.conformity).toBe('Nonconforming')
    expect(['Close Conformity', 'Acceptable Conformity', 'Marginally Acceptable']).toContain(
      clean.analysis.benfordFirst.conformity,
    )
    expect(clean.analysis.summary.flaggedTransactionCount).toBeLessThan(
      apex.analysis.summary.flaggedTransactionCount,
    )
  })

  it('plants the advertised Apex and Meridian exception patterns', () => {
    const apex = load('apex')
    const meridian = load('meridian')
    expect(apex.analysis.summary.ruleCounts.threshold_split).toBeGreaterThan(0)
    expect(apex.analysis.summary.ruleCounts.duplicate).toBeGreaterThan(0)
    expect(apex.analysis.summary.ruleCounts.round_number).toBeGreaterThan(0)
    expect(apex.analysis.summary.ruleCounts.weekend_after_hours).toBeGreaterThan(0)
    expect(apex.analysis.vendors.some((vendor) => vendor.vendor === 'Northbridge Advisory LLC' && vendor.concentration > 0.12)).toBe(true)
    expect(apex.analysis.vendors.find((vendor) => vendor.vendor === 'Northbridge Advisory LLC')?.riskScore).toBeGreaterThanOrEqual(50)
    expect(apex.analysis.vendors.find((vendor) => vendor.vendor === 'Northbridge Advisory LLC')?.triggeredRules.length).toBeGreaterThanOrEqual(3)
    expect(meridian.analysis.summary.ruleCounts.threshold_split).toBeGreaterThan(0)
    expect(meridian.analysis.summary.ruleCounts.duplicate).toBeGreaterThan(0)
    expect(meridian.analysis.summary.ruleCounts.statistical_outlier).toBeGreaterThan(0)
  })
})
