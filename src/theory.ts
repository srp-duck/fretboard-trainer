import type { PitchClass } from './music'

export type ScaleType = 'major' | 'minor' | 'lydian'

export const SCALE_TYPES: { id: ScaleType; label: string }[] = [
  { id: 'major', label: 'Major' },
  { id: 'minor', label: 'Minor' },
  { id: 'lydian', label: 'Lydian' },
]

/** Semitone steps from the root for each degree. */
const STEPS: Record<ScaleType, number[]> = {
  major: [0, 2, 4, 5, 7, 9, 11],
  minor: [0, 2, 3, 5, 7, 8, 10],
  lydian: [0, 2, 4, 6, 7, 9, 11],
}

const LETTERS = ['C', 'D', 'E', 'F', 'G', 'A', 'B']
const LETTER_PC = [0, 2, 4, 5, 7, 9, 11]

/** A spelled note: a letter plus an accidental (-1 = ♭, 0 = natural, 1 = ♯, ±2 = double). */
export interface Spelled {
  letter: number
  acc: number
}

export const pcOfSpelled = (n: Spelled): PitchClass => (((LETTER_PC[n.letter] + n.acc) % 12) + 12) % 12

const ACC = { '-2': '𝄫', '-1': '♭', '0': '', '1': '♯', '2': '𝄪' } as Record<string, string>
export const spelledName = (n: Spelled) => LETTERS[n.letter] + ACC[String(n.acc)]

/** Spell a scale from a spelled root so that each letter appears exactly once. */
function spellFrom(root: Spelled, type: ScaleType): Spelled[] {
  const rootPc = pcOfSpelled(root)
  return STEPS[type].map((step, i) => {
    const letter = (root.letter + i) % 7
    const want = (rootPc + step) % 12
    let acc = want - LETTER_PC[letter]
    if (acc > 6) acc -= 12
    if (acc < -6) acc += 12
    return { letter, acc }
  })
}

export interface Scale {
  root: Spelled
  type: ScaleType
  notes: Spelled[]
}

/**
 * The scale on a root pitch class, spelled with the fewest accidentals and no double
 * sharps or flats (e.g. D♭ major rather than C♯ major, C♯ minor rather than D♭ minor).
 */
export function scaleOn(rootPc: PitchClass, type: ScaleType): Scale {
  const candidates: Spelled[] = []
  for (let letter = 0; letter < 7; letter++) {
    for (const acc of [-1, 0, 1]) if (pcOfSpelled({ letter, acc }) === rootPc) candidates.push({ letter, acc })
  }
  const options = candidates
    .map((root) => ({ root, notes: spellFrom(root, type) }))
    .filter((o) => o.notes.every((n) => Math.abs(n.acc) < 2))
    .map((o) => ({ ...o, count: o.notes.filter((n) => n.acc !== 0).length, sharp: o.notes.some((n) => n.acc > 0) }))
  // Ties (F♯/G♭ major, D♯/E♭ minor): sharps for major and lydian, flats for minor.
  options.sort((a, b) => a.count - b.count || (type === 'minor' ? +a.sharp - +b.sharp : +b.sharp - +a.sharp))
  const best = options[0]
  return { root: best.root, type, notes: best.notes }
}

export const scaleTitle = (s: Scale) => `${spelledName(s.root)} ${s.type}`

/**
 * The 12 answer choices, one per pitch class, starting from the root: notes of the
 * answer keep their spelling (e.g. E♯ in F♯ major), the others follow the key
 * (sharps in sharp keys, else flats).
 */
export function answerChoices(root: Spelled, notes: Spelled[], sharpKey: boolean): { pc: PitchClass; name: string }[] {
  const FLAT = ['C', 'D♭', 'D', 'E♭', 'E', 'F', 'G♭', 'G', 'A♭', 'A', 'B♭', 'B']
  const SHARP = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B']
  const rootPc = pcOfSpelled(root)
  return Array.from({ length: 12 }, (_, i) => {
    const pc = (rootPc + i) % 12
    const inAnswer = notes.find((n) => pcOfSpelled(n) === pc)
    return { pc, name: inAnswer ? spelledName(inAnswer) : (sharpKey ? SHARP : FLAT)[pc] }
  })
}

export const isSharpKey = (notes: Spelled[]) => notes.some((n) => n.acc > 0)

// ---------- chords ----------

export type ChordType = 'major' | 'maj7' | 'sus2' | 'sus4'

export interface ChordDef {
  id: ChordType
  label: string
  /** Shown after the root, e.g. "Cmaj7". */
  symbol: string
  /** Name in the question, e.g. "C major 7th". */
  name: string
  /** Scale degrees of the major scale on the root. */
  degrees: number[]
  hint: string
}

export const CHORD_TYPES: ChordDef[] = [
  {
    id: 'major',
    label: 'Major',
    symbol: '',
    name: 'major',
    degrees: [1, 3, 5],
    hint: 'Notes 1, 3 and 5 of the major scale: root, major 3rd (4 semitones up) and perfect 5th (7 semitones up).',
  },
  {
    id: 'maj7',
    label: 'Major 7th',
    symbol: 'maj7',
    name: 'major 7th',
    degrees: [1, 3, 5, 7],
    hint: 'Notes 1, 3, 5 and 7 of the major scale: a major chord plus the major 7th (11 semitones up, one semitone below the root).',
  },
  {
    id: 'sus2',
    label: 'Sus2',
    symbol: 'sus2',
    name: 'sus2',
    degrees: [1, 2, 5],
    hint: 'Notes 1, 2 and 5 of the major scale: the 3rd is replaced by the 2nd (2 semitones up), plus the perfect 5th (7 semitones up).',
  },
  {
    id: 'sus4',
    label: 'Sus4',
    symbol: 'sus4',
    name: 'sus4',
    degrees: [1, 4, 5],
    hint: 'Notes 1, 4 and 5 of the major scale: the 3rd is replaced by the perfect 4th (5 semitones up), plus the perfect 5th (7 semitones up).',
  },
]

export interface Chord {
  def: ChordDef
  root: Spelled
  notes: Spelled[]
  /** The major scale the chord is built from, for spelling the other choices. */
  scale: Scale
}

/** A chord on a root, spelled from the major scale on that root (D♭ rather than C♯). */
export function chordOn(rootPc: PitchClass, type: ChordType): Chord {
  const def = CHORD_TYPES.find((c) => c.id === type)!
  const scale = scaleOn(rootPc, 'major')
  return { def, root: scale.root, notes: def.degrees.map((d) => scale.notes[d - 1]), scale }
}

export const chordTitle = (c: Chord) => `${spelledName(c.root)} ${c.def.name}`
export const chordSymbol = (c: Chord) => spelledName(c.root) + c.def.symbol

/** Label for a root in the settings, e.g. "C" or "C♯/D♭". */
export function rootLabel(pc: PitchClass) {
  const FLAT = ['C', 'D♭', 'D', 'E♭', 'E', 'F', 'G♭', 'G', 'A♭', 'A', 'B♭', 'B']
  const SHARP = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B']
  return FLAT[pc] === SHARP[pc] ? FLAT[pc] : `${SHARP[pc]}/${FLAT[pc]}`
}

// ---------- intervals (ear training) ----------

export type IntervalDirection = 'ascending' | 'descending' | 'harmonic'

export const INTERVAL_DIRECTIONS: { id: IntervalDirection; label: string }[] = [
  { id: 'ascending', label: 'Ascending' },
  { id: 'descending', label: 'Descending' },
  { id: 'harmonic', label: 'Harmonic' },
]

export interface IntervalDef {
  /** Size in semitones, which also identifies the interval. */
  semitones: number
  short: string
  name: string
  /** Letter steps above the lower note, for spelling (a 3rd is 2 letters up). */
  letters: number
}

export const INTERVALS: IntervalDef[] = [
  { semitones: 1, short: 'm2', name: 'minor 2nd', letters: 1 },
  { semitones: 2, short: 'M2', name: 'major 2nd', letters: 1 },
  { semitones: 3, short: 'm3', name: 'minor 3rd', letters: 2 },
  { semitones: 4, short: 'M3', name: 'major 3rd', letters: 2 },
  { semitones: 5, short: 'P4', name: 'perfect 4th', letters: 3 },
  { semitones: 6, short: 'TT', name: 'tritone', letters: 3 },
  { semitones: 7, short: 'P5', name: 'perfect 5th', letters: 4 },
  { semitones: 8, short: 'm6', name: 'minor 6th', letters: 5 },
  { semitones: 9, short: 'M6', name: 'major 6th', letters: 5 },
  { semitones: 10, short: 'm7', name: 'minor 7th', letters: 6 },
  { semitones: 11, short: 'M7', name: 'major 7th', letters: 6 },
  { semitones: 12, short: 'P8', name: 'octave', letters: 7 },
]

export const intervalDef = (semitones: number) => INTERVALS.find((i) => i.semitones === semitones)!

/** The two notes of an interval above a MIDI note, spelled (C–E♭, not C–D♯), with octave numbers. */
export function spellInterval(lowMidi: number, semitones: number): [string, string] {
  const low = scaleOn(((lowMidi % 12) + 12) % 12, 'major').root
  const def = intervalDef(semitones)
  const letter = (low.letter + def.letters) % 7
  const want = (pcOfSpelled(low) + semitones) % 12
  let acc = want - LETTER_PC[letter]
  if (acc > 6) acc -= 12
  if (acc < -6) acc += 12
  const high = { letter, acc }
  return [withOctave(low, lowMidi), withOctave(high, lowMidi + semitones)]
}

/** Scientific octave number follows the letter (B♯3 is the same key as C4). */
function withOctave(n: Spelled, midi: number) {
  const octave = Math.round((midi - LETTER_PC[n.letter] - n.acc) / 12) - 1
  return `${spelledName(n)}${octave}`
}

/** MIDI note name for range pickers, e.g. "E2" or "C♯4". */
export function midiName(midi: number) {
  const SHARP = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B']
  return `${SHARP[midi % 12]}${Math.floor(midi / 12) - 1}`
}
