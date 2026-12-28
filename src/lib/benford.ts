import type { BenfordResult, ConformityLabel, DigitBin, Transaction } from '../types'
import { chiSquarePValue } from './chiSquare'

export const FIRST_DIGIT_CRITICAL_05 = 15.507
export const SECOND_DIGIT_CRITICAL_05 = 16.919

export function expectedFirstDigitFrequency(digit: number): number {
  if (digit < 1 || digit > 9) return 0
  return Math.log10(1 + 1 / digit)
}

export function expectedSecondDigitFrequency(digit: number): number {
  if (digit < 0 || digit > 9) return 0
  let probability = 0
  for (let first = 1; first <= 9; first += 1) {
    probability += Math.log10(1 + 1 / (10 * first + digit))
  }
  return probability
}

export function leadingDigits(amount: number): { first: number; second: number } | null {
  const absolute = Math.abs(amount)
  if (!Number.isFinite(absolute) || absolute === 0) return null
  // Scientific notation avoids log10 floating-point errors on exact powers of ten.
  const scientific = absolute.toExponential(12)
  const first = Number(scientific[0])
  const second = Number(scientific[2])
  if (!Number.isInteger(first) || first < 1 || first > 9) return null
  if (!Number.isInteger(second) || second < 0 || second > 9) return null
  return { first, second }
}

export function firstDigit(amount: number): number | null {
  return leadingDigits(amount)?.first ?? null
}

export function secondDigit(amount: number): number | null {
  if (Math.abs(amount) < 10) return null
  return leadingDigits(amount)?.second ?? null
}

export function classifyFirstDigitMad(mad: number): ConformityLabel {
  if (mad <= 0.006) return 'Close Conformity'
  if (mad <= 0.012) return 'Acceptable Conformity'
  if (mad <= 0.015) return 'Marginally Acceptable'
  return 'Nonconforming'
}

export function classifySecondDigitMad(mad: number): ConformityLabel {
  if (mad <= 0.008) return 'Close Conformity'
  if (mad <= 0.012) return 'Acceptable Conformity'
  if (mad <= 0.016) return 'Marginally Acceptable'
  return 'Nonconforming'
}

export function meanAbsoluteDeviation(observed: number[], expected: number[]): number {
  if (observed.length === 0 || observed.length !== expected.length) return 0
  const total = observed.reduce((sum, value, index) => sum + Math.abs(value - (expected[index] ?? 0)), 0)
  return total / observed.length
}

export function chiSquareStatistic(observedCounts: number[], expectedCounts: number[]): number {
  return observedCounts.reduce((sum, observed, index) => {
    const expected = expectedCounts[index] ?? 0
    if (expected <= 0) return sum
    return sum + (observed - expected) ** 2 / expected
  }, 0)
}

function analyzeDigits(
  amounts: number[],
  order: 'first' | 'second',
): BenfordResult {
  const digits = order === 'first' ? [1, 2, 3, 4, 5, 6, 7, 8, 9] : [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]
  const counts = new Map<number, number>(digits.map((digit) => [digit, 0]))
  let n = 0

  for (const amount of amounts) {
    const digit = order === 'first' ? firstDigit(amount) : secondDigit(amount)
    if (digit === null) continue
    counts.set(digit, (counts.get(digit) ?? 0) + 1)
    n += 1
  }

  const expectedFrequencies = digits.map((digit) =>
    order === 'first' ? expectedFirstDigitFrequency(digit) : expectedSecondDigitFrequency(digit),
  )
  const observedCounts = digits.map((digit) => counts.get(digit) ?? 0)
  const observedFrequencies = observedCounts.map((count) => (n === 0 ? 0 : count / n))
  const expectedCounts = expectedFrequencies.map((frequency) => frequency * n)
  const bins: DigitBin[] = digits.map((digit, index) => ({
    digit,
    observedCount: observedCounts[index] ?? 0,
    observedFrequency: observedFrequencies[index] ?? 0,
    expectedFrequency: expectedFrequencies[index] ?? 0,
    expectedCount: expectedCounts[index] ?? 0,
    deviation: (observedFrequencies[index] ?? 0) - (expectedFrequencies[index] ?? 0),
  }))

  const chiSquare = n === 0 ? 0 : chiSquareStatistic(observedCounts, expectedCounts)
  const degreesOfFreedom = digits.length - 1
  const mad = meanAbsoluteDeviation(observedFrequencies, expectedFrequencies)
  const conformity =
    order === 'first' ? classifyFirstDigitMad(mad) : classifySecondDigitMad(mad)

  return {
    order,
    n,
    bins,
    chiSquare,
    degreesOfFreedom,
    pValue: n === 0 ? 1 : chiSquarePValue(chiSquare, degreesOfFreedom),
    mad,
    conformity,
    criticalValue05: order === 'first' ? FIRST_DIGIT_CRITICAL_05 : SECOND_DIGIT_CRITICAL_05,
  }
}

export function analyzeBenford(transactions: Transaction[], order: 'first' | 'second'): BenfordResult {
  return analyzeDigits(
    transactions.map((transaction) => transaction.amount),
    order,
  )
}

export function transactionsForDigit(
  transactions: Transaction[],
  order: 'first' | 'second',
  digit: number,
): Transaction[] {
  return transactions.filter((transaction) => {
    const value = order === 'first' ? firstDigit(transaction.amount) : secondDigit(transaction.amount)
    return value === digit
  })
}
