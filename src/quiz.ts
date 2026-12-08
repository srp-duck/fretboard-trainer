import { ALL_PCS, NATURALS, noteAt, pcOf, type PitchClass } from './music'
import type { Settings } from './settings'
import type { PositionStats } from './stats'

export interface Position {
  string: number
  fret: number
}

export type Question =
  | { mode: 'name'; pos: Position; pc: PitchClass }
  | { mode: 'find'; string: number; pc: PitchClass; prompt: string }
  | { mode: 'findAll'; pc: PitchClass; targets: Position[]; prompt: string }

export const posKey = (p: Position) => `${p.string}:${p.fret}`

export function notePool(s: Settings): PitchClass[] {
  if (s.notePool === 'naturals') return NATURALS
  if (s.notePool === 'custom') return s.customNotes.length ? [...s.customNotes].sort((a, b) => a - b) : NATURALS
  return ALL_PCS
}

/** Every fretboard position that is in play under the current settings. */
export function candidates(s: Settings): Position[] {
  const pool = notePool(s)
  const out: Position[] = []
  for (const string of s.strings) {
    for (let fret = s.minFret; fret <= s.maxFret; fret++) {
      if (pool.includes(pcOf(noteAt(s.tuning, string, fret)))) out.push({ string, fret })
    }
  }
  return out
}

function weightFor(stats: PositionStats | undefined, adaptive: boolean) {
  if (!adaptive || !stats || stats.attempts === 0) return adaptive ? 2 : 1
  const errorRate = 1 - stats.correct / stats.attempts
  const avgMs = stats.totalMs / stats.attempts
  // Weak or slow spots come up more often; well-known ones still appear now and then.
  return 0.4 + errorRate * 4 + Math.min(avgMs / 4000, 1.5)
}

function weightedPick<T>(items: T[], weight: (t: T) => number): T {
  const ws = items.map(weight)
  let r = Math.random() * ws.reduce((a, b) => a + b, 0)
  for (let i = 0; i < items.length; i++) {
    r -= ws[i]
    if (r <= 0) return items[i]
  }
  return items[items.length - 1]
}

export function nextQuestion(
  s: Settings,
  stats: Record<string, PositionStats>,
  previous: Question | null,
  spell: (pc: PitchClass) => string,
): Question | null {
  const all = candidates(s)
  if (all.length === 0) return null

  if (s.mode === 'findAll') {
    const pcs = [...new Set(all.map((p) => pcOf(noteAt(s.tuning, p.string, p.fret))))]
    const choices = pcs.length > 1 && previous?.mode === 'findAll' ? pcs.filter((pc) => pc !== previous.pc) : pcs
    const pc = weightedPick(choices, (pc) => {
      const ps = all.filter((p) => pcOf(noteAt(s.tuning, p.string, p.fret)) === pc)
      return ps.reduce((sum, p) => sum + weightFor(stats[posKey(p)], s.adaptive), 0) / ps.length
    })
    const targets = all.filter((p) => pcOf(noteAt(s.tuning, p.string, p.fret)) === pc)
    return { mode: 'findAll', pc, targets, prompt: spell(pc) }
  }

  let pool = all
  if (previous && all.length > 1) {
    if (previous.mode === 'name') pool = all.filter((p) => posKey(p) !== posKey(previous.pos))
    if (previous.mode === 'find')
      pool = all.filter(
        (p) => !(p.string === previous.string && pcOf(noteAt(s.tuning, p.string, p.fret)) === previous.pc),
      )
    if (pool.length === 0) pool = all
  }
  const pos = weightedPick(pool, (p) => weightFor(stats[posKey(p)], s.adaptive))
  const pc = pcOf(noteAt(s.tuning, pos.string, pos.fret))
  if (s.mode === 'name') return { mode: 'name', pos, pc }
  return { mode: 'find', string: pos.string, pc, prompt: spell(pc) }
}

/** Positions on a string (within range) that hold the given pitch class. */
export function positionsOnString(s: Settings, string: number, pc: PitchClass): Position[] {
  const out: Position[] = []
  for (let fret = s.minFret; fret <= s.maxFret; fret++) {
    if (pcOf(noteAt(s.tuning, string, fret)) === pc) out.push({ string, fret })
  }
  return out
}
