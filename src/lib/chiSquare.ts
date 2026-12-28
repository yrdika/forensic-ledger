/** Lanczos approximation of ln Γ(z) for z > 0. */
export function logGamma(z: number): number {
  const coefficients = [
    76.18009172947146, -86.50532032941677, 24.01409824083091, -1.231739572450155,
    0.1208650973866179e-2, -0.5395239384953e-5,
  ]
  let x = z
  let y = z
  let tmp = x + 5.5
  tmp -= (x + 0.5) * Math.log(tmp)
  let series = 1.000000000190015
  for (const coefficient of coefficients) {
    y += 1
    series += coefficient / y
  }
  return -tmp + Math.log((2.5066282746310005 * series) / x)
}

function gammaSeries(a: number, x: number): number {
  const maxIterations = 200
  const epsilon = 3e-12
  if (x <= 0) return 0
  let ap = a
  let sum = 1 / a
  let delta = sum
  for (let n = 1; n <= maxIterations; n += 1) {
    ap += 1
    delta *= x / ap
    sum += delta
    if (Math.abs(delta) < Math.abs(sum) * epsilon) break
  }
  return sum * Math.exp(-x + a * Math.log(x) - logGamma(a))
}

function gammaContinuedFraction(a: number, x: number): number {
  const maxIterations = 200
  const epsilon = 3e-12
  const fpMin = 1e-30
  let b = x + 1 - a
  let c = 1 / fpMin
  let d = 1 / b
  let h = d
  for (let i = 1; i <= maxIterations; i += 1) {
    const an = -i * (i - a)
    b += 2
    d = an * d + b
    if (Math.abs(d) < fpMin) d = fpMin
    c = b + an / c
    if (Math.abs(c) < fpMin) c = fpMin
    d = 1 / d
    const delta = d * c
    h *= delta
    if (Math.abs(delta - 1) < epsilon) break
  }
  return Math.exp(-x + a * Math.log(x) - logGamma(a)) * h
}

/** Regularized lower incomplete gamma P(a, x). */
export function regularizedGammaP(a: number, x: number): number {
  if (x < 0 || a <= 0) return Number.NaN
  if (x === 0) return 0
  if (x < a + 1) return gammaSeries(a, x)
  return 1 - gammaContinuedFraction(a, x)
}

/** Upper-tail p-value for a chi-square statistic. */
export function chiSquarePValue(chiSquare: number, degreesOfFreedom: number): number {
  if (!Number.isFinite(chiSquare) || degreesOfFreedom <= 0) return Number.NaN
  if (chiSquare <= 0) return 1
  const p = 1 - regularizedGammaP(degreesOfFreedom / 2, chiSquare / 2)
  return Math.min(1, Math.max(0, p))
}
