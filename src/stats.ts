import { useCallback, useEffect, useState } from 'react'

export interface PositionStats {
  attempts: number
  correct: number
  totalMs: number
}

type StatsMap = Record<string, PositionStats>

const keyFor = (tuning: number[]) => `fretboard-trainer.stats.v1.${tuning.join('-')}`

function load(tuning: number[]): StatsMap {
  try {
    return JSON.parse(localStorage.getItem(keyFor(tuning)) ?? '{}') as StatsMap
  } catch {
    return {}
  }
}

/** Per-position accuracy and speed, remembered separately for each tuning. */
export function usePositionStats(tuning: number[]) {
  const tuningKey = tuning.join('-')
  const [state, setState] = useState(() => ({ tuningKey, stats: load(tuning) }))

  // Reload when the tuning changes (derived-state pattern, no effect needed).
  let current = state
  if (state.tuningKey !== tuningKey) {
    current = { tuningKey, stats: load(tuning) }
    setState(current)
  }

  useEffect(() => {
    localStorage.setItem(`fretboard-trainer.stats.v1.${state.tuningKey}`, JSON.stringify(state.stats))
  }, [state])

  const record = useCallback((key: string, correct: boolean, ms: number) => {
    setState((s) => {
      const prev = s.stats[key] ?? { attempts: 0, correct: 0, totalMs: 0 }
      return {
        ...s,
        stats: {
          ...s.stats,
          [key]: {
            attempts: prev.attempts + 1,
            correct: prev.correct + (correct ? 1 : 0),
            totalMs: prev.totalMs + Math.min(ms, 15000),
          },
        },
      }
    })
  }, [])

  const clear = useCallback(() => setState((s) => ({ ...s, stats: {} })), [])

  return { stats: current.stats, record, clear }
}
