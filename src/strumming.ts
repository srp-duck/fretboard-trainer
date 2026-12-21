/** Random strumming patterns in 4/4. */

export type Stroke = 'D' | 'U' | null
export type StrumDensity = 'sparse' | 'medium' | 'busy'

export const BPM_MIN = 30
export const BPM_MAX = 240

export const BEATS_PER_BAR = 4

/**
 * Chance that a slot is strummed, by its place in the beat. Down strums sit on the beat
 * (and on the "&" with 16ths), up strums between them, the way the strumming hand moves.
 */
const CHANCE: Record<8 | 16, Record<StrumDensity, number[]>> = {
  8: { sparse: [0.7, 0.3], medium: [0.8, 0.5], busy: [0.9, 0.72] },
  16: { sparse: [0.8, 0.1, 0.35, 0.3], medium: [0.85, 0.22, 0.5, 0.45], busy: [0.9, 0.4, 0.7, 0.65] },
}

/** A random one-bar pattern in 4/4. */
export function makePattern(sub: 8 | 16, density: StrumDensity, startOnOne: boolean, prev: Stroke[] | null): Stroke[] {
  const perBeat = sub / BEATS_PER_BAR
  const chance = CHANCE[sub][density]
  const minHits = sub === 8 ? 3 : 5
  let best: Stroke[] = []
  for (let tries = 0; tries < 30; tries++) {
    const p: Stroke[] = Array.from({ length: sub }, (_, i) => {
      const pos = i % perBeat
      if (i === 0 && startOnOne) return 'D'
      if (Math.random() >= chance[pos]) return null
      return pos % 2 === 0 ? 'D' : 'U'
    })
    best = p
    const hits = p.filter(Boolean).length
    if (hits < minHits) continue
    if (prev && prev.length === p.length && prev.every((s, i) => s === p[i])) continue
    break
  }
  return best
}

export const COUNT_NAMES: Record<8 | 16, string[]> = { 8: ['', '&'], 16: ['', 'e', '&', 'a'] }

export const patternText = (p: Stroke[]) => p.map((s) => s ?? '–').join(' ')
