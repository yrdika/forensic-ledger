export function mean(values: number[]): number {
  if (values.length === 0) return 0
  return values.reduce((sum, value) => sum + value, 0) / values.length
}

export function median(values: number[]): number {
  if (values.length === 0) return 0
  const sorted = [...values].sort((a, b) => a - b)
  const mid = Math.floor(sorted.length / 2)
  if (sorted.length % 2 === 0) {
    return ((sorted[mid - 1] ?? 0) + (sorted[mid] ?? 0)) / 2
  }
  return sorted[mid] ?? 0
}

export function quantile(values: number[], q: number): number {
  if (values.length === 0) return 0
  const sorted = [...values].sort((a, b) => a - b)
  const position = (sorted.length - 1) * q
  const base = Math.floor(position)
  const rest = position - base
  const lower = sorted[base] ?? 0
  const upper = sorted[base + 1] ?? lower
  return lower + rest * (upper - lower)
}

export function medianAbsoluteDeviation(values: number[], center = median(values)): number {
  if (values.length === 0) return 0
  return median(values.map((value) => Math.abs(value - center)))
}

/**
 * Modified Z-score using the median and MAD.
 * The 0.6745 factor makes the score comparable to a standard Z-score
 * under normality (Iglewicz & Hoaglin).
 */
export function modifiedZScore(value: number, values: number[]): number {
  const center = median(values)
  const mad = medianAbsoluteDeviation(values, center)
  if (mad === 0) return 0
  return (0.6745 * (value - center)) / mad
}

export function iqrBounds(values: number[], k: number): { lower: number; upper: number; iqr: number } {
  const q1 = quantile(values, 0.25)
  const q3 = quantile(values, 0.75)
  const iqr = q3 - q1
  return { lower: q1 - k * iqr, upper: q3 + k * iqr, iqr }
}

export function daysBetween(a: Date, b: Date): number {
  const ms = Math.abs(a.getTime() - b.getTime())
  return ms / (1000 * 60 * 60 * 24)
}

export function normalizeKey(value: string): string {
  return value.trim().toLowerCase().replace(/\s+/g, ' ')
}

export function cents(value: number): number {
  return Math.round(value * 100)
}
