import { useCallback, useEffect, useState } from 'react'
import Fretboard from './Fretboard'
import { ALL_PCS, NATURALS, STANDARD_GUITAR, noteAt, noteName, pcOf, type PitchClass } from './music'
import './App.css'

const TUNING = STANDARD_GUITAR.tuning
const FRET_COUNT = 12
const STRINGS = TUNING.map((_, i) => i)

interface Question {
  string: number
  fret: number
  pc: PitchClass
}

function randomQuestion(maxFret: number, pool: PitchClass[], prev: Question | null): Question {
  const options: Question[] = []
  for (const string of STRINGS)
    for (let fret = 0; fret <= maxFret; fret++) {
      const pc = pcOf(noteAt(TUNING, string, fret))
      if (pool.includes(pc) && !(prev && prev.string === string && prev.fret === fret)) options.push({ string, fret, pc })
    }
  return options[Math.floor(Math.random() * options.length)]
}

export default function App() {
  const [maxFret, setMaxFret] = useState(12)
  const [allNotes, setAllNotes] = useState(false)
  const pool = allNotes ? ALL_PCS : NATURALS

  const [q, setQ] = useState<Question>(() => randomQuestion(maxFret, pool, null))
  const [wrong, setWrong] = useState<PitchClass[]>([])
  const [solved, setSolved] = useState(false)
  const [score, setScore] = useState({ correct: 0, total: 0 })

  const next = useCallback((frets = maxFret, all = allNotes) => {
    setQ((prev) => randomQuestion(frets, all ? ALL_PCS : NATURALS, prev))
    setWrong([])
    setSolved(false)
  }, [maxFret, allNotes])

  // Move on shortly after a correct answer.
  useEffect(() => {
    if (!solved) return
    const t = setTimeout(() => next(), 800)
    return () => clearTimeout(t)
  }, [solved, next])

  const answer = (pc: PitchClass) => {
    if (solved) return
    if (pc === q.pc) {
      setSolved(true)
      setScore((s) => ({ correct: s.correct + (wrong.length === 0 ? 1 : 0), total: s.total + 1 }))
    } else {
      setWrong((w) => [...w, pc])
    }
  }

  return (
    <div className="app">
      <header>
        <h1>
          <span className="logo">𝄞</span> Fretboard Trainer
        </h1>
        <div className="stats-bar">
          Score <b>{score.correct}</b>/{score.total}
        </div>
        <div className="header-actions">
          <label>
            Frets 0–
            <select value={maxFret} onChange={(e) => {
                setMaxFret(+e.target.value)
                next(+e.target.value)
              }}>
              {[5, 7, 12].map((f) => (
                <option key={f}>{f}</option>
              ))}
            </select>
          </label>
          <label>
            <input type="checkbox" checked={allNotes} onChange={(e) => {
                setAllNotes(e.target.checked)
                next(maxFret, e.target.checked)
              }} /> Sharps
          </label>
        </div>
      </header>

      <main>
        <div className="prompt">
          What note is this?{' '}
          <span className="sub">
            string {TUNING.length - q.string}, fret {q.fret}
          </span>
        </div>

        <div className="board-wrap">
          <Fretboard
            stringCount={TUNING.length}
            fretCount={FRET_COUNT}
            minFret={0}
            maxFret={maxFret}
            activeStrings={STRINGS}
            markers={[
              {
                string: q.string,
                fret: q.fret,
                kind: solved ? 'correct' : 'target',
                label: solved ? noteName(q.pc, 'sharps') : undefined,
              },
            ]}
            leftHanded={false}
            lowStringOnTop={false}
            showFretNumbers
            showInlays
            stringLabels={TUNING.map((m) => noteName(pcOf(m), 'sharps'))}
          />
        </div>

        <div className="answers">
          {pool.map((pc) => (
            <button
              key={pc}
              className={wrong.includes(pc) ? 'wrong' : solved && pc === q.pc ? 'correct' : ''}
              disabled={solved || wrong.includes(pc)}
              onClick={() => answer(pc)}
            >
              {noteName(pc, 'sharps')}
            </button>
          ))}
        </div>
      </main>
    </div>
  )
}
