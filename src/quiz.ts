import { pcAt, type PitchClass } from './music'
import type { ChordType, IntervalDirection, ScaleType } from './theory'
import type { IntervalSpeed } from './IntervalQuiz'

export type Mode = 'select-string' | 'select-fret' | 'select-board' | 'identify-single' | 'identify-fret' | 'free' | 'scales' | 'chords' | 'intervals' | 'strumming'

export interface Settings {
  /** Notes chosen in the Notes row. */
  notes: PitchClass[]
  minFret: number
  maxFret: number
  /** Spell accidentals as sharps instead of flats. */
  sharps: boolean
  /** Per quiz: answer on the fretboard, or with string/fret dropdowns (fretboard hidden). */
  input: Partial<Record<Mode, InputMethod>>
  /** Identify per fret: pick frets at random, or go through them in order. */
  fretOrder: 'random' | 'ascending'
  /** Strings to practise (indices into the tuning, 0 = low E). Missing means all. */
  strings?: number[]
  /** Music theory, scales: which scale types to ask about. */
  scaleTypes: ScaleType[]
  /** Music theory, scales: which root notes can come up. */
  scaleRoots: PitchClass[]
  /** Music theory, chords: which chord types to ask about. */
  chordTypes: ChordType[]
  /** Music theory, chords: which root notes can come up. */
  chordRoots: PitchClass[]
  /** Ear training: intervals to ask about, in semitones. */
  intervals: number[]
  /** Ear training: ascending, descending and/or played together. */
  intervalDirections: IntervalDirection[]
  /** Ear training: lowest and highest MIDI note either note may be. */
  intervalLow: number
  intervalHigh: number
  /** Ear training: time between the two notes. */
  intervalSpeed: IntervalSpeed
  /** Ear training: play each new question straight away. */
  intervalAutoplay: boolean
  /** Strumming: tempo in beats per minute. */
  strumBpm: number
  /** Strumming: grid of the pattern, 8th or 16th notes. */
  strumSubdivision: 8 | 16
  /** Strumming: how many of the grid's slots are strummed. */
  strumDensity: 'sparse' | 'medium' | 'busy'
  /** Strumming: bars of count-in before the first pattern. */
  strumCountIn: number
  /** Strumming: how many bars each pattern is played before the next one. */
  strumRepeat: number
  /** Strumming: metronome click on or off. */
  strumClick: boolean
  /** Strumming: beat 1 is always a down strum. */
  strumStartOnOne: boolean
}

export type InputMethod = 'board' | 'dropdowns'

/** One note to place in dropdown mode, with the constraint the quiz puts on it. */
export interface ManualRow {
  pc: PitchClass
  string?: number
  fret?: number
}

export function manualRows(r: Round): ManualRow[] {
  // Identify quizzes name notes instead (note buttons or note dropdowns), so they have no rows.
  if (r.kind === 'identify') return []
  if (r.mode === 'select-string') return [{ pc: r.pc, string: r.string }]
  if (r.mode === 'select-fret') return r.targets.map(() => ({ pc: r.pc, fret: r.fret }))
  return r.targets.map(() => ({ pc: r.pc }))
}

export interface Pos {
  string: number
  fret: number
}

export const key = (p: Pos) => `${p.string}:${p.fret}`
export const samePos = (a: Pos, b: Pos) => a.string === b.string && a.fret === b.fret

export type Round =
  | {
      kind: 'identify'
      mode: 'identify-single' | 'identify-fret'
      fret: number
      targets: Pos[]
      solved: string[]
      /** Wrong guesses per target key. */
      wrong: Record<string, PitchClass[]>
    }
  | {
      kind: 'select'
      mode: 'select-string' | 'select-fret' | 'select-board'
      pc: PitchClass
      string: number
      fret: number
      targets: Pos[]
      found: Pos[]
      wrong: Pos[]
      /** Per string, one hit is enough; per fret and complete board need every position. */
      needAll: boolean
    }

export function notePool(s: Settings): PitchClass[] {
  return [...s.notes].sort((a, b) => a - b)
}

function shuffle<T>(items: T[]): T[] {
  const out = [...items]
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[out[i], out[j]] = [out[j], out[i]]
  }
  return out
}

const pick = <T>(items: T[]): T => items[Math.floor(Math.random() * items.length)]

/** Prefer something different from last time when there is a choice. */
function pickFresh<T>(items: T[], isRepeat: (t: T) => boolean): T {
  const fresh = items.filter((t) => !isRepeat(t))
  return pick(fresh.length ? fresh : items)
}

export function newRound(mode: Mode, tuning: number[], s: Settings, prev: Round | null): Round | null {
  if (mode === 'free' || mode === 'scales' || mode === 'chords' || mode === 'intervals' || mode === 'strumming') return null
  const pool = notePool(s)
  const cands: Pos[] = []
  for (let string = 0; string < tuning.length; string++) {
    if (s.strings && !s.strings.includes(string)) continue
    for (let fret = s.minFret; fret <= s.maxFret; fret++)
      if (pool.includes(pcAt(tuning, string, fret))) cands.push({ string, fret })
  }
  // The per-fret modes never ask about open strings; identifying per fret also skips
  // fret 12, which is just the open strings again.
  if (mode === 'identify-fret' || mode === 'select-fret') {
    // In order, frets 1 to 12 are all included.
    const skip12 = mode === 'identify-fret' && s.fretOrder !== 'ascending'
    const fretted = cands.filter((c) => c.fret > 0 && !(skip12 && c.fret === 12))
    cands.length = 0
    cands.push(...fretted)
  }
  if (cands.length === 0) return null
  const pcOfPos = (p: Pos) => pcAt(tuning, p.string, p.fret)

  if (mode === 'identify-single') {
    const p = pickFresh(cands, (c) => prev?.kind === 'identify' && samePos(c, prev.targets[0]))
    return { kind: 'identify', mode, fret: p.fret, targets: [p], solved: [], wrong: {} }
  }

  if (mode === 'identify-fret') {
    const frets = [...new Set(cands.map((c) => c.fret))].sort((a, b) => a - b)
    let fret: number
    if (s.fretOrder === 'ascending') {
      // Next fret up from the last one, starting again at the lowest after the top.
      const last = prev?.mode === mode ? prev.fret : -1
      fret = frets.find((f) => f > last) ?? frets[0]
    } else {
      fret = pickFresh(frets, (f) => prev?.mode === mode && prev.fret === f)
    }
    // Random order, so the dropdown list doesn't always run string by string.
    const targets = shuffle(cands.filter((c) => c.fret === fret))
    return { kind: 'identify', mode, fret, targets, solved: [], wrong: {} }
  }

  const repeat = (p: Pos) =>
    prev?.kind === 'select' &&
    pcOfPos(p) === prev.pc &&
    (mode === 'select-board' || (mode === 'select-string' ? p.string === prev.string : p.fret === prev.fret))
  const p = pickFresh(cands, repeat)
  const pc = pcOfPos(p)
  const targets = cands.filter(
    (c) =>
      pcOfPos(c) === pc &&
      (mode === 'select-board' || (mode === 'select-string' ? c.string === p.string : c.fret === p.fret)),
  )
  return {
    kind: 'select',
    mode,
    pc,
    string: p.string,
    fret: p.fret,
    targets,
    found: [],
    wrong: [],
    needAll: mode !== 'select-string',
  }
}

export function isDone(r: Round) {
  if (r.kind === 'identify') return r.solved.length === r.targets.length
  return r.needAll ? r.found.length === r.targets.length : r.found.length > 0
}
