import { useCallback, useEffect, useState } from 'react'
import type { PitchClass } from './music'
import { answerChoices, scaleOn, scaleTitle, spelledName, pcOfSpelled, type Scale, type ScaleType } from './theory'

interface Props {
  types: ScaleType[]
  roots: PitchClass[]
  score: { correct: number; wrong: number }
  onMark: (ok: boolean) => void
  onResetScore: () => void
}

interface Question {
  scale: Scale
  found: PitchClass[]
  wrong: PitchClass[]
}

function pickQuestion(types: ScaleType[], roots: PitchClass[], prev: Scale | null): Question | null {
  const combos = types.flatMap((type) => roots.map((root) => ({ type, root })))
  if (!combos.length) return null
  // Don't ask the same scale twice in a row, when there's a choice.
  const fresh = combos.filter((c) => !prev || c.type !== prev.type || c.root !== pcOfSpelled(prev.root))
  const from = fresh.length ? fresh : combos
  const c = from[Math.floor(Math.random() * from.length)]
  return { scale: scaleOn(c.root, c.type), found: [], wrong: [] }
}

/** "Which notes are in the X scale?": tap every note of the scale. */
export default function ScalesQuiz({ types, roots, score, onMark, onResetScore }: Props) {
  const [q, setQ] = useState<Question | null>(() => pickQuestion(types, roots, null))
  const settingsKey = `${types.join()}|${roots.join()}`
  const [lastKey, setLastKey] = useState(settingsKey)
  // New question when the settings change.
  if (settingsKey !== lastKey) {
    setLastKey(settingsKey)
    setQ(pickQuestion(types, roots, q?.scale ?? null))
  }

  const scalePcs = q ? q.scale.notes.map(pcOfSpelled) : []
  const done = !!q && scalePcs.every((pc) => q.found.includes(pc))
  const next = useCallback(() => setQ((cur) => pickQuestion(types, roots, cur?.scale ?? null)), [types, roots])

  const choose = (pc: PitchClass) => {
    if (!q || done || q.found.includes(pc) || q.wrong.includes(pc)) return
    const ok = scalePcs.includes(pc)
    onMark(ok)
    setQ(ok ? { ...q, found: [...q.found, pc] } : { ...q, wrong: [...q.wrong, pc] })
  }

  // Enter / Space moves on once the scale is complete.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.key === 'Enter' || e.key === ' ') && done && !(e.target instanceof HTMLButtonElement)) {
        e.preventDefault()
        next()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [done, next])

  if (!q) return <p className="prompt">Pick at least one scale and one root note in the settings.</p>

  return (
    <>
      <p className="prompt">
        <span>
          Which notes are in the <b>{scaleTitle(q.scale)}</b> scale?
        </span>
      </p>

      <div className="scale-choices">
        {answerChoices(q.scale).map(({ pc, name }) => {
          const state = q.found.includes(pc) ? 'correct' : q.wrong.includes(pc) ? 'wrong' : ''
          return (
            <button
              key={pc}
              className={`scale-chip ${state}`}
              aria-pressed={state !== ''}
              disabled={done || state !== ''}
              onClick={() => choose(pc)}
            >
              {name}
            </button>
          )
        })}
      </div>

      <p className={`scale-reveal ${done ? '' : 'hidden'}`} aria-live="polite">
        {done ? q.scale.notes.map(spelledName).join(' · ') : ' '}
      </p>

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
        <button className="pill next" disabled={!done} onClick={next}>
          Next {q.found.length}/7 →
        </button>
      </div>
    </>
  )
}
