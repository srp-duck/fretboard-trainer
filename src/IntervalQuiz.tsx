import { useCallback, useEffect, useRef, useState } from 'react'
import { playNotes, stopAll } from './audio'
import { INTERVALS, intervalDef, spellInterval, type IntervalDirection } from './theory'

export type IntervalSpeed = 'slow' | 'normal' | 'fast'

/** Seconds between the two notes of a melodic interval. */
const GAP: Record<IntervalSpeed, number> = { slow: 1.2, normal: 0.8, fast: 0.5 }

interface Question {
  semitones: number
  direction: IntervalDirection
  /** MIDI note of the lower note. */
  low: number
  wrong: number[]
  solved: boolean
}

interface Props {
  intervals: number[]
  directions: IntervalDirection[]
  /** Lowest and highest MIDI note either note may be. */
  low: number
  high: number
  speed: IntervalSpeed
  autoplay: boolean
  score: { correct: number; wrong: number }
  onMark: (ok: boolean) => void
  onResetScore: () => void
}

type Pool = Pick<Props, 'intervals' | 'directions' | 'low' | 'high'>

function pickQuestion(p: Pool, prev: Question | null): Question | null {
  const items: Omit<Question, 'wrong' | 'solved'>[] = []
  for (const semitones of p.intervals)
    for (const direction of p.directions)
      for (let low = p.low; low + semitones <= p.high; low++) items.push({ semitones, direction, low })
  if (!items.length) return null
  // Don't ask the same interval the same way twice in a row, when there's a choice.
  const fresh = items.filter((it) => !prev || it.semitones !== prev.semitones || it.direction !== prev.direction)
  const from = fresh.length ? fresh : items
  return { ...from[Math.floor(Math.random() * from.length)], wrong: [], solved: false }
}

function play(semitones: number, direction: IntervalDirection, low: number, speed: IntervalSpeed) {
  const high = low + semitones
  const gap = GAP[speed]
  playNotes(
    direction === 'harmonic'
      ? [
          { midi: low, at: 0 },
          { midi: high, at: 0 },
        ]
      : [
          { midi: direction === 'ascending' ? low : high, at: 0 },
          { midi: direction === 'ascending' ? high : low, at: gap },
        ],
  )
}

const DIRECTION_TEXT: Record<IntervalDirection, string> = {
  ascending: 'going up',
  descending: 'going down',
  harmonic: 'played together',
}

/** Hear two notes, name the interval between them. */
export default function IntervalQuiz({ intervals, directions, low, high, speed, autoplay, score, onMark, onResetScore }: Props) {
  const [q, setQ] = useState<Question | null>(() => pickQuestion({ intervals, directions, low, high }, null))
  const settingsKey = `${intervals.join()}|${directions.join()}|${low}|${high}`
  const [lastKey, setLastKey] = useState(settingsKey)
  if (settingsKey !== lastKey) {
    setLastKey(settingsKey)
    setQ(pickQuestion({ intervals, directions, low, high }, q))
  }

  const replay = useCallback(() => {
    if (q) play(q.semitones, q.direction, q.low, speed)
  }, [q, speed])

  // Play each new question straight away (if turned on).
  const asked = useRef<Question | null>(null)
  useEffect(() => {
    if (!q || asked.current === q || q.solved || q.wrong.length) return
    asked.current = q
    if (autoplay) play(q.semitones, q.direction, q.low, speed)
  }, [q, autoplay, speed])
  useEffect(() => stopAll, [])

  const next = useCallback(() => setQ((cur) => pickQuestion({ intervals, directions, low, high }, cur)), [intervals, directions, low, high])

  const choose = (semitones: number) => {
    if (!q) return
    // Once solved, tapping an interval plays it from the same note, to compare.
    if (q.solved) {
      if (q.low + semitones <= 127) play(semitones, q.direction, q.low, speed)
      return
    }
    if (q.wrong.includes(semitones)) return
    const ok = semitones === q.semitones
    onMark(ok)
    setQ(ok ? { ...q, solved: true } : { ...q, wrong: [...q.wrong, semitones] })
  }

  // Space or R replays; Enter moves on once answered.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return
      const t = e.target
      if (t instanceof HTMLInputElement || t instanceof HTMLSelectElement || t instanceof HTMLTextAreaElement) return
      if (document.querySelector('.settings-backdrop')) return
      if (e.key === 'Enter' && q?.solved) {
        e.preventDefault()
        next()
      } else if (e.key === ' ' || e.key.toLowerCase() === 'r') {
        e.preventDefault()
        replay()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [q, next, replay])

  if (!q) return <p className="prompt">Pick at least one interval and direction, and a note range wide enough for them, in the settings.</p>

  const def = intervalDef(q.semitones)
  const [lowName, highName] = spellInterval(q.low, q.semitones)
  const shown = INTERVALS.filter((i) => intervals.includes(i.semitones))

  return (
    <>
      <p className="prompt">
        <span>
          Which interval is this? <span className="muted">Two notes, {DIRECTION_TEXT[q.direction]}.</span>
        </span>
      </p>

      <div className="ear-play">
        <button className="play-button" onClick={replay} aria-label="Play the interval again" title="Play again (Space or R)">
          <svg viewBox="0 0 24 24" width="30" height="30" aria-hidden="true">
            <path d="M8 5.5v13l11-6.5z" fill="currentColor" />
          </svg>
        </button>
        <span className="muted">
          Play again <kbd>Space</kbd>
        </span>
      </div>

      <div className="scale-choices interval-choices">
        {shown.map((i) => {
          const state = q.solved && i.semitones === q.semitones ? 'correct' : q.wrong.includes(i.semitones) ? 'wrong' : ''
          return (
            <button
              key={i.semitones}
              className={`scale-chip interval-chip ${state}`}
              aria-pressed={state !== ''}
              aria-label={i.name}
              title={q.solved ? `Hear a ${i.name} from ${lowName}` : i.name}
              disabled={!q.solved && q.wrong.includes(i.semitones)}
              onClick={() => choose(i.semitones)}
            >
              <span>{i.short}</span>
              <small>{i.name}</small>
            </button>
          )
        })}
      </div>

      <div className="scale-reveal-block">
        <p className={`scale-reveal ${q.solved ? '' : 'hidden'}`} aria-live="polite">
          {q.solved
            ? `${def.name[0].toUpperCase()}${def.name.slice(1)}: ${q.direction === 'descending' ? `${highName} → ${lowName}` : q.direction === 'harmonic' ? `${lowName} + ${highName}` : `${lowName} → ${highName}`}`
            : ' '}
        </p>
        <p className={`muted setting-note ${q.solved ? '' : 'hidden'}`}>Tap any interval to hear it from the same note.</p>
      </div>

      <div className="score-row">
        <span>
          Correct: <b className="good">{score.correct}</b>
        </span>
        <span>
          False: <b className="bad">{score.wrong}</b>
        </span>
        <button className="pill reset" onClick={onResetScore} title="Reset counters">
          ↺
        </button>
        <div className="score-actions">
          {!q.solved && (
            <button className="pill skip" onClick={next} title="Skip this question">
              Skip
            </button>
          )}
          <button className="pill next" disabled={!q.solved} onClick={next}>
            Next →
          </button>
        </div>
      </div>
    </>
  )
}
