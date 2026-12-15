import { useCallback, useEffect, useState } from 'react'
import type { PitchClass } from './music'
import {
  answerChoices,
  chordOn,
  chordSymbol,
  chordTitle,
  isSharpKey,
  pcOfSpelled,
  scaleOn,
  scaleTitle,
  spelledName,
  type ChordType,
  type ScaleType,
  type Spelled,
} from './theory'

/** One question: find every note of a scale or chord. */
interface Item {
  /** Identifies the scale/chord, to avoid asking the same one twice in a row. */
  id: string
  root: Spelled
  notes: Spelled[]
  sharpKey: boolean
  prompt: React.ReactNode
  hint?: React.ReactNode
  /** Shuffle the note chips, keeping notes on the same letter (D♭ D) together. */
  shuffle?: boolean
  /** Notes must be picked in order, starting from the root. */
  ordered?: boolean
}

type Choice = { pc: PitchClass; name: string }

/** Group the chips by letter (e.g. D♭ and D, or E and E♯), then shuffle the groups. */
function shuffledChoices(choices: Choice[]): Choice[] {
  const groups = new Map<string, Choice[]>()
  for (const c of [...choices].sort((a, b) => accOrder(a.name) - accOrder(b.name))) {
    const g = groups.get(c.name[0]) ?? []
    g.push(c)
    groups.set(c.name[0], g)
  }
  const list = [...groups.values()]
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[list[i], list[j]] = [list[j], list[i]]
  }
  return list.flat()
}
const accOrder = (name: string) => (name.includes('♭') ? -1 : name.includes('♯') ? 1 : 0)

interface Question {
  item: Item
  choices: Choice[]
  found: PitchClass[]
  wrong: PitchClass[]
}

interface Props {
  types: string[]
  roots: PitchClass[]
  make: (type: string, root: PitchClass) => Item
  score: { correct: number; wrong: number }
  onMark: (ok: boolean) => void
  onResetScore: () => void
}

function pickQuestion(p: Pick<Props, 'types' | 'roots' | 'make'>, prev: Item | null): Question | null {
  const items = p.types.flatMap((type) => p.roots.map((root) => p.make(type, root)))
  if (!items.length) return null
  // Don't ask the same one twice in a row, when there's a choice.
  const fresh = items.filter((it) => it.id !== prev?.id)
  const from = fresh.length ? fresh : items
  const item = from[Math.floor(Math.random() * from.length)]
  const choices = answerChoices(item.root, item.notes, item.sharpKey)
  return { item, choices: item.shuffle ? shuffledChoices(choices) : choices, found: [], wrong: [] }
}

/** Tap every note of the scale or chord in the question. */
function TheoryQuiz({ types, roots, make, score, onMark, onResetScore }: Props) {
  const [q, setQ] = useState<Question | null>(() => pickQuestion({ types, roots, make }, null))
  const [hintOpen, setHintOpen] = useState(false)
  // In-order quizzes: a scale note picked too early flashes red but stays pickable.
  const [flash, setFlash] = useState<PitchClass | null>(null)
  useEffect(() => {
    if (flash === null) return
    const t = setTimeout(() => setFlash(null), 600)
    return () => clearTimeout(t)
  }, [flash])
  const settingsKey = `${types.join()}|${roots.join()}`
  const [lastKey, setLastKey] = useState(settingsKey)
  // New question when the settings change.
  if (settingsKey !== lastKey) {
    setLastKey(settingsKey)
    setQ(pickQuestion({ types, roots, make }, q?.item ?? null))
    setHintOpen(false)
  }

  const pcs = q ? q.item.notes.map(pcOfSpelled) : []
  const done = !!q && pcs.every((pc) => q.found.includes(pc))
  const next = useCallback(() => {
    setQ((cur) => pickQuestion({ types, roots, make }, cur?.item ?? null))
    setHintOpen(false)
  }, [types, roots, make])

  const choose = (pc: PitchClass) => {
    if (!q || done || q.found.includes(pc) || q.wrong.includes(pc)) return
    const ok = q.item.ordered ? pc === pcs[q.found.length] : pcs.includes(pc)
    onMark(ok)
    if (ok) setQ({ ...q, found: [...q.found, pc] })
    else if (pcs.includes(pc)) setFlash(pc)
    else setQ({ ...q, wrong: [...q.wrong, pc] })
  }

  // Enter / Space moves on once every note is found.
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

  if (!q) return <p className="prompt">Pick at least one type and one root note in the settings.</p>

  return (
    <>
      <p className="prompt">
        <span>{q.item.prompt}</span>
      </p>

      <div className="scale-choices">
        {q.choices.map(({ pc, name }) => {
          const state = q.found.includes(pc) ? 'correct' : q.wrong.includes(pc) || flash === pc ? 'wrong' : ''
          return (
            <button
              key={pc}
              className={`scale-chip ${state}`}
              aria-pressed={state !== ''}
              disabled={done || q.found.includes(pc) || q.wrong.includes(pc)}
              onClick={() => choose(pc)}
            >
              {name}
            </button>
          )
        })}
      </div>

      {q.item.hint && (
        <div className="hint">
          {hintOpen || done ? (
            <p className="hint-text">💡 {q.item.hint}</p>
          ) : (
            <button className="link-button" onClick={() => setHintOpen(true)}>
              💡 Show hint
            </button>
          )}
        </div>
      )}

      <p className={`scale-reveal ${done || (q.item.ordered && q.found.length) ? '' : 'hidden'}`} aria-live="polite">
        {done
          ? q.item.notes.map(spelledName).join(' · ')
          : q.item.ordered && q.found.length
            ? `${q.item.notes.slice(0, q.found.length).map(spelledName).join(' · ')} · …`
            : '\u00a0'}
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
        <div className="score-actions">
          {!done && (
            <button className="pill skip" onClick={next} title="Skip this question">
              Skip
            </button>
          )}
          <button className="pill next" disabled={!done} onClick={next}>
            Next {q.found.length}/{q.item.notes.length} →
          </button>
        </div>
      </div>
    </>
  )
}

type Shared = Omit<Props, 'types' | 'make'>

const makeScale = (type: string, root: PitchClass): Item => {
  const s = scaleOn(root, type as ScaleType)
  return {
    id: `${type}-${root}`,
    root: s.root,
    notes: s.notes,
    sharpKey: isSharpKey(s.notes),
    shuffle: true,
    ordered: true,
    prompt: (
      <>
        Which notes are in the <b>{scaleTitle(s)}</b> scale? <span className="muted">In order, from the root.</span>
      </>
    ),
  }
}

const makeChord = (type: string, root: PitchClass): Item => {
  const c = chordOn(root, type as ChordType)
  return {
    id: `${type}-${root}`,
    root: c.root,
    notes: c.notes,
    sharpKey: isSharpKey(c.scale.notes),
    prompt: (
      <>
        Build the <b>{chordTitle(c)}</b> chord{c.def.symbol && <span className="muted"> ({chordSymbol(c)})</span>}
      </>
    ),
    hint: (
      <>
        {c.def.hint} The {spelledName(c.root)} major scale is {c.scale.notes.map(spelledName).join(' ')}.
      </>
    ),
  }
}

export function ScalesQuiz({ types, ...rest }: Shared & { types: ScaleType[] }) {
  return <TheoryQuiz types={types} make={makeScale} {...rest} />
}

export function ChordsQuiz({ types, ...rest }: Shared & { types: ChordType[] }) {
  return <TheoryQuiz types={types} make={makeChord} {...rest} />
}
