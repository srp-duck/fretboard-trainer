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
 * The 12 answer choices, one per pitch class from C: notes of the scale keep their scale
 * spelling (e.g. E♯ in F♯ major), the others follow the key (sharps in sharp keys, else flats).
 */
export function answerChoices(s: Scale): { pc: PitchClass; name: string }[] {
  const sharpKey = s.notes.some((n) => n.acc > 0)
  const FLAT = ['C', 'D♭', 'D', 'E♭', 'E', 'F', 'G♭', 'G', 'A♭', 'A', 'B♭', 'B']
  const SHARP = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B']
  return Array.from({ length: 12 }, (_, pc) => {
    const inScale = s.notes.find((n) => pcOfSpelled(n) === pc)
    return { pc, name: inScale ? spelledName(inScale) : (sharpKey ? SHARP : FLAT)[pc] }
  })
}

/** Label for a root in the settings, e.g. "C" or "C♯/D♭". */
export function rootLabel(pc: PitchClass) {
  const FLAT = ['C', 'D♭', 'D', 'E♭', 'E', 'F', 'G♭', 'G', 'A♭', 'A', 'B♭', 'B']
  const SHARP = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B']
  return FLAT[pc] === SHARP[pc] ? FLAT[pc] : `${SHARP[pc]}/${FLAT[pc]}`
}
