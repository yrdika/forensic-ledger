import { describe, expect, it } from 'vitest'
import { chiSquarePValue, logGamma, regularizedGammaP } from './chiSquare'

describe('chi-square helpers', () => {
  it('matches known log-gamma values', () => {
    expect(logGamma(1)).toBeCloseTo(0, 8)
    expect(logGamma(2)).toBeCloseTo(0, 8)
    expect(logGamma(5)).toBeCloseTo(Math.log(24), 8)
  })

  it('returns a regularized gamma near 1 for large x', () => {
    expect(regularizedGammaP(4, 40)).toBeGreaterThan(0.999)
  })

  it('recovers the 5% critical p-value for df = 1 and df = 8', () => {
    expect(chiSquarePValue(3.8414588, 1)).toBeCloseTo(0.05, 3)
    expect(chiSquarePValue(15.507313, 8)).toBeCloseTo(0.05, 3)
  })

  it('returns 1 for a zero statistic', () => {
    expect(chiSquarePValue(0, 8)).toBe(1)
  })
})
