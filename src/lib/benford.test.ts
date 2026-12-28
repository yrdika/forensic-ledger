import { describe, expect, it } from 'vitest'
import {
  analyzeBenford,
  chiSquareStatistic,
  classifyFirstDigitMad,
  classifySecondDigitMad,
  expectedFirstDigitFrequency,
  expectedSecondDigitFrequency,
  firstDigit,
  meanAbsoluteDeviation,
  secondDigit,
  transactionsForDigit,
} from './benford'
import type { Transaction } from '../types'
import { createRng, logUniform, roundCents } from './rng'

function txn(amount: number, index: number): Transaction {
  return {
    id: `t${index}`,
    rowIndex: index,
    date: new Date(2025, 0, 6, 10, 0),
    dateRaw: '2025-01-06 10:00',
    hasTime: true,
    amount,
    vendor: 'Test Vendor',
    account: 'Expenses',
    invoiceId: `INV-${index}`,
    description: '',
    approver: 'Auditor',
  }
}

describe("Benford's Law engine", () => {
  it('computes canonical first-digit probabilities', () => {
    expect(expectedFirstDigitFrequency(1)).toBeCloseTo(Math.log10(2), 12)
    expect(expectedFirstDigitFrequency(9)).toBeCloseTo(Math.log10(1 + 1 / 9), 12)
    const total = [1, 2, 3, 4, 5, 6, 7, 8, 9].reduce(
      (sum, digit) => sum + expectedFirstDigitFrequency(digit),
      0,
    )
    expect(total).toBeCloseTo(1, 12)
  })

  it('computes second-digit probabilities that sum to 1', () => {
    const total = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].reduce(
      (sum, digit) => sum + expectedSecondDigitFrequency(digit),
      0,
    )
    expect(total).toBeCloseTo(1, 12)
    expect(expectedSecondDigitFrequency(0)).toBeGreaterThan(expectedSecondDigitFrequency(9))
  })

  it('extracts leading digits from ordinary and scientific amounts', () => {
    expect(firstDigit(1234.56)).toBe(1)
    expect(secondDigit(1234.56)).toBe(2)
    expect(firstDigit(0.0456)).toBe(4)
    expect(secondDigit(87)).toBe(7)
    expect(firstDigit(-908)).toBe(9)
    expect(firstDigit(1000)).toBe(1)
    expect(secondDigit(1000)).toBe(0)
    expect(firstDigit(0)).toBeNull()
    expect(secondDigit(7)).toBeNull()
  })

  it('returns MAD 0 and chi-square 0 when observed frequencies match expectation', () => {
    const expected = [0.3, 0.7]
    expect(meanAbsoluteDeviation(expected, expected)).toBe(0)
    expect(chiSquareStatistic([30, 70], [30, 70])).toBe(0)
  })

  it('classifies Nigrini first-digit and second-digit MAD bands', () => {
    expect(classifyFirstDigitMad(0.004)).toBe('Close Conformity')
    expect(classifyFirstDigitMad(0.006)).toBe('Close Conformity')
    expect(classifyFirstDigitMad(0.009)).toBe('Acceptable Conformity')
    expect(classifyFirstDigitMad(0.014)).toBe('Marginally Acceptable')
    expect(classifyFirstDigitMad(0.015)).toBe('Marginally Acceptable')
    expect(classifyFirstDigitMad(0.016)).toBe('Nonconforming')
    expect(classifySecondDigitMad(0.007)).toBe('Close Conformity')
    expect(classifySecondDigitMad(0.011)).toBe('Acceptable Conformity')
    expect(classifySecondDigitMad(0.015)).toBe('Marginally Acceptable')
    expect(classifySecondDigitMad(0.02)).toBe('Nonconforming')
  })

  it('finds close conformity on a log-uniform sample and nonconformity on a biased sample', () => {
    const rng = createRng(42)
    const conforming = Array.from({ length: 2500 }, (_, index) =>
      txn(roundCents(logUniform(rng, 10, 100000)), index),
    )
    const first = analyzeBenford(conforming, 'first')
    expect(first.n).toBe(2500)
    expect(first.mad).toBeLessThan(0.012)
    expect(['Close Conformity', 'Acceptable Conformity']).toContain(first.conformity)

    const biased = Array.from({ length: 800 }, (_, index) => txn(9000 + (index % 50), index))
    const biasedResult = analyzeBenford(biased, 'first')
    expect(biasedResult.conformity).toBe('Nonconforming')
    expect(biasedResult.chiSquare).toBeGreaterThan(biasedResult.criticalValue05)
  })

  it('filters transactions by selected digit', () => {
    const rows = [txn(123, 0), txn(198, 1), txn(245, 2), txn(19, 3)]
    expect(transactionsForDigit(rows, 'first', 1).map((row) => row.amount)).toEqual([123, 198, 19])
    expect(transactionsForDigit(rows, 'second', 9).map((row) => row.amount)).toEqual([198, 19])
  })
})
