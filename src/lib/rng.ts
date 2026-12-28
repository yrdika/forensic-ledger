/** Deterministic mulberry32 PRNG so sample ledgers are reproducible. */
export function createRng(seed: number): () => number {
  let t = seed >>> 0
  return () => {
    t += 0x6d2b79f5
    let r = Math.imul(t ^ (t >>> 15), 1 | t)
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r)
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296
  }
}

export function randInt(rng: () => number, min: number, max: number): number {
  return min + Math.floor(rng() * (max - min + 1))
}

export function pick<T>(rng: () => number, items: readonly T[]): T {
  return items[Math.floor(rng() * items.length)] as T
}

export function logUniform(rng: () => number, min: number, max: number): number {
  const logMin = Math.log10(min)
  const logMax = Math.log10(max)
  return 10 ** (logMin + rng() * (logMax - logMin))
}

export function roundCents(value: number): number {
  return Math.round(value * 100) / 100
}
