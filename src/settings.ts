import { useEffect, useState } from 'react'
import { TUNING_PRESETS, type Accidentals } from './music'

export type QuizMode = 'name' | 'find' | 'findAll'
export type NotePool = 'naturals' | 'all' | 'custom'

export interface Settings {
  mode: QuizMode
  tuning: number[]
  presetId: string
  minFret: number
  maxFret: number
  /** Fret count drawn on the board. */
  fretCount: number
  /** Indices into tuning of strings to quiz on. */
  strings: number[]
  notePool: NotePool
  customNotes: number[]
  accidentals: Accidentals
  leftHanded: boolean
  /** Draw the lowest string at the top (like looking down at the guitar). */
  lowStringOnTop: boolean
  showFretNumbers: boolean
  showInlays: boolean
  revealAllAfterAnswer: boolean
  showAnswerButtonsAsGrid: boolean
  autoAdvance: boolean
  autoAdvanceMs: number
  sound: boolean
  adaptive: boolean
  timerSeconds: number
}

const standard = TUNING_PRESETS[0]

export const DEFAULT_SETTINGS: Settings = {
  mode: 'name',
  tuning: standard.tuning,
  presetId: standard.id,
  minFret: 0,
  maxFret: 12,
  fretCount: 15,
  strings: standard.tuning.map((_, i) => i),
  notePool: 'naturals',
  customNotes: [0, 2, 4, 5, 7, 9, 11],
  accidentals: 'sharps',
  leftHanded: false,
  lowStringOnTop: false,
  showFretNumbers: true,
  showInlays: true,
  revealAllAfterAnswer: false,
  showAnswerButtonsAsGrid: false,
  autoAdvance: true,
  autoAdvanceMs: 900,
  sound: true,
  adaptive: true,
  timerSeconds: 0,
}

const KEY = 'fretboard-trainer.settings.v1'

function load(): Settings {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return DEFAULT_SETTINGS
    const s = { ...DEFAULT_SETTINGS, ...JSON.parse(raw) } as Settings
    s.strings = s.strings.filter((i) => i < s.tuning.length)
    if (s.strings.length === 0) s.strings = s.tuning.map((_, i) => i)
    return s
  } catch {
    return DEFAULT_SETTINGS
  }
}

export function useSettings() {
  const [settings, setSettings] = useState<Settings>(load)
  useEffect(() => {
    localStorage.setItem(KEY, JSON.stringify(settings))
  }, [settings])
  const update = (patch: Partial<Settings>) => setSettings((s) => ({ ...s, ...patch }))
  const reset = () => setSettings(DEFAULT_SETTINGS)
  return { settings, update, reset }
}
