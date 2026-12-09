import type { Mode } from './quiz'

export const GAME_LENGTH = 50

export interface GameResult {
  /** ISO date and time the game finished. */
  date: string
  mode: Mode
  input: 'board' | 'dropdowns'
  /** Notes answered right on the first try. */
  right: number
  /** Notes that needed more than one try. */
  wrong: number
  /** Total wrong answers given along the way. */
  mistakes: number
  seconds: number
}

const KEY = 'fretboard-trainer.games'

export function loadGames(): GameResult[] {
  try {
    const list = JSON.parse(localStorage.getItem(KEY) ?? '[]')
    return Array.isArray(list) ? list : []
  } catch {
    return []
  }
}

export function saveGame(result: GameResult) {
  localStorage.setItem(KEY, JSON.stringify([...loadGames(), result]))
}

export function clearGames() {
  localStorage.removeItem(KEY)
}
