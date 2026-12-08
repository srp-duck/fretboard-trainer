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

export interface Instrument {
  id: string
  name: string
  /** Open-string MIDI notes, lowest-pitched string first. */
  tuning: number[]
}

export const STANDARD_GUITAR: Instrument = {
  id: 'guitar-standard',
  name: 'Guitar · Standard (EADGBE)',
  tuning: [40, 45, 50, 55, 59, 64],
}

export const noteAt = (tuning: number[], string: number, fret: number) => tuning[string] + fret

/** Ordinal label for a string, counting from the highest-pitched string as 1 (guitar convention). */
export function stringLabel(tuning: number[], string: number, acc: Accidentals): string {
  const num = tuning.length - string
  return `${num} (${noteName(pcOf(tuning[string]), acc === 'both' ? 'sharps' : acc)})`
}
