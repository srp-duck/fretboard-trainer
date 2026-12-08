// Pitch classes: 0 = C, 1 = C#/Db, ... 11 = B
export type PitchClass = number

export type Accidentals = 'sharps' | 'flats' | 'both'

const SHARP_NAMES = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B']
const FLAT_NAMES = ['C', 'D♭', 'D', 'E♭', 'E', 'F', 'G♭', 'G', 'A♭', 'A', 'B♭', 'B']

export const NATURALS: PitchClass[] = [0, 2, 4, 5, 7, 9, 11]
export const ALL_PCS: PitchClass[] = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]

export const isNatural = (pc: PitchClass) => NATURALS.includes(pc)

export function pcOf(midi: number): PitchClass {
  return ((midi % 12) + 12) % 12
}

/** Display name for a pitch class according to the accidental preference. */
export function noteName(pc: PitchClass, acc: Accidentals): string {
  if (isNatural(pc)) return SHARP_NAMES[pc]
  if (acc === 'sharps') return SHARP_NAMES[pc]
  if (acc === 'flats') return FLAT_NAMES[pc]
  return `${SHARP_NAMES[pc]}/${FLAT_NAMES[pc]}`
}

/** One concrete spelling; with 'both' a random one is picked (useful for prompts). */
export function spelledName(pc: PitchClass, acc: Accidentals): string {
  if (acc === 'both' && !isNatural(pc)) {
    return Math.random() < 0.5 ? SHARP_NAMES[pc] : FLAT_NAMES[pc]
  }
  return noteName(pc, acc)
}

export function midiToName(midi: number, acc: Accidentals = 'sharps'): string {
  const pc = pcOf(midi)
  const name = acc === 'both' ? SHARP_NAMES[pc] : noteName(pc, acc)
  return `${name}${Math.floor(midi / 12) - 1}`
}

/** Parse e.g. "E2", "F#3", "Bb1" into a MIDI number. */
export function nameToMidi(name: string): number | null {
  const m = /^\s*([A-Ga-g])([#♯b♭]?)(-?\d)\s*$/.exec(name)
  if (!m) return null
  const base = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }[m[1].toUpperCase() as 'C']
  const acc = m[2] === '#' || m[2] === '♯' ? 1 : m[2] === 'b' || m[2] === '♭' ? -1 : 0
  return (Number(m[3]) + 1) * 12 + base + acc
}

export interface Instrument {
  id: string
  name: string
  /** Open-string MIDI notes, lowest-pitched string first. */
  tuning: number[]
}

export const TUNING_PRESETS: Instrument[] = [
  { id: 'guitar-standard', name: 'Guitar · Standard (EADGBE)', tuning: [40, 45, 50, 55, 59, 64] },
  { id: 'guitar-drop-d', name: 'Guitar · Drop D (DADGBE)', tuning: [38, 45, 50, 55, 59, 64] },
  { id: 'guitar-dadgad', name: 'Guitar · DADGAD', tuning: [38, 45, 50, 55, 57, 62] },
  { id: 'guitar-open-g', name: 'Guitar · Open G (DGDGBD)', tuning: [38, 43, 50, 55, 59, 62] },
  { id: 'guitar-half-down', name: 'Guitar · Half step down', tuning: [39, 44, 49, 54, 58, 63] },
  { id: 'guitar-7', name: '7-string guitar (BEADGBE)', tuning: [35, 40, 45, 50, 55, 59, 64] },
  { id: 'bass-4', name: 'Bass · 4-string (EADG)', tuning: [28, 33, 38, 43] },
  { id: 'bass-5', name: 'Bass · 5-string (BEADG)', tuning: [23, 28, 33, 38, 43] },
  { id: 'ukulele', name: 'Ukulele (GCEA)', tuning: [67, 60, 64, 69] },
]

export const noteAt = (tuning: number[], string: number, fret: number) => tuning[string] + fret

/** Ordinal label for a string, counting from the highest-pitched string as 1 (guitar convention). */
export function stringLabel(tuning: number[], string: number, acc: Accidentals): string {
  const num = tuning.length - string
  return `${num} (${noteName(pcOf(tuning[string]), acc === 'both' ? 'sharps' : acc)})`
}
