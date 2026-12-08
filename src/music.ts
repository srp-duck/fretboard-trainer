// Pitch classes: 0 = C, 1 = Db, ... 11 = B
export type PitchClass = number

const FLAT_NAMES = ['C', 'D♭', 'D', 'E♭', 'E', 'F', 'G♭', 'G', 'A♭', 'A', 'B♭', 'B']
const SHARP_NAMES = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B']

export const NATURALS: PitchClass[] = [0, 2, 4, 5, 7, 9, 11]
export const ALL_PCS: PitchClass[] = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]

export const isNatural = (pc: PitchClass) => NATURALS.includes(pc)

export const pcOf = (midi: number): PitchClass => ((midi % 12) + 12) % 12

export const noteName = (pc: PitchClass, sharps = false) => (sharps ? SHARP_NAMES : FLAT_NAMES)[pc]

/** Pastel colour per note, walking round the colour wheel from C. */
export function noteColor(pc: PitchClass) {
  const hue = (pc * 30 + 355) % 360
  return {
    fill: `hsl(${hue} 62% 80%)`,
    border: `hsl(${hue} 38% 42%)`,
  }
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

export const pcAt = (tuning: number[], string: number, fret: number) => pcOf(noteAt(tuning, string, fret))

/** String name for prompts, e.g. "A string" or "high E string". */
export function stringName(tuning: number[], string: number) {
  const name = noteName(pcOf(tuning[string]))
  const dupes = tuning.filter((m) => pcOf(m) === pcOf(tuning[string]))
  if (dupes.length > 1) return `${string === tuning.length - 1 ? 'high ' : string === 0 ? 'low ' : ''}${name} string`
  return `${name} string`
}
