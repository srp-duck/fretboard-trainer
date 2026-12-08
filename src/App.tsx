import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import Fretboard, { type Marker } from './Fretboard'
import SettingsPanel from './SettingsPanel'
import { buzz, pluck } from './audio'
import { noteAt, noteName, pcOf, spelledName, stringLabel, type PitchClass } from './music'
import { candidates, nextQuestion, notePool, posKey, positionsOnString, type Position, type Question } from './quiz'
import { useSettings } from './settings'
import { usePositionStats } from './stats'
import './App.css'

type Phase = 'asking' | 'solved' | 'timeout'

interface Round {
  q: Question | null
  phase: Phase
  mistakes: number
  wrongNames: PitchClass[]
  wrongSpots: Position[]
  found: Position[]
  hit: Position | null
  askedAt: number
}

const emptySession = { answered: 0, correct: 0, streak: 0, best: 0, totalMs: 0 }

export default function App() {
  const { settings: s, update, reset } = useSettings()
  const { stats, record, clear } = usePositionStats(s.tuning)
  const [settingsOpen, setSettingsOpen] = useState(() => window.innerWidth > 1100)
  const [heatmap, setHeatmap] = useState(false)
  const [session, setSession] = useState(emptySession)
  const [round, setRound] = useState<Round>({
    q: null,
    phase: 'asking',
    mistakes: 0,
    wrongNames: [],
    wrongSpots: [],
    found: [],
    hit: null,
    askedAt: 0,
  })

  const spell = useCallback((pc: PitchClass) => spelledName(pc, s.accidentals), [s.accidentals])
  const statsRef = useRef(stats)
  const settingsRef = useRef(s)
  useLayoutEffect(() => {
    statsRef.current = stats
    settingsRef.current = s
  })

  const advance = useCallback(() => {
    setRound((r) => ({
      q: nextQuestion(settingsRef.current, statsRef.current, r.q, spell),
      phase: 'asking',
      mistakes: 0,
      wrongNames: [],
      wrongSpots: [],
      found: [],
      hit: null,
      askedAt: performance.now(),
    }))
  }, [spell])

  // New question whenever anything that defines the question space changes.
  const quizKey = JSON.stringify([s.mode, s.tuning, s.strings, s.minFret, s.maxFret, s.notePool, s.customNotes, s.accidentals])
  useEffect(() => {
    advance()
  }, [quizKey, advance])

  const finish = useCallback(
    (correct: boolean) => {
      const ms = performance.now() - round.askedAt
      setSession((x) => {
        const streak = correct ? x.streak + 1 : 0
        return {
          answered: x.answered + 1,
          correct: x.correct + (correct ? 1 : 0),
          streak,
          best: Math.max(x.best, streak),
          totalMs: x.totalMs + Math.min(ms, 15000),
        }
      })
      return ms
    },
    [round.askedAt],
  )

  const q = round.q

  // Auto-advance after solving.
  useEffect(() => {
    if (round.phase === 'asking' || !s.autoAdvance) return
    const t = setTimeout(advance, round.phase === 'timeout' ? Math.max(s.autoAdvanceMs, 1800) : s.autoAdvanceMs)
    return () => clearTimeout(t)
  }, [round.phase, s.autoAdvance, s.autoAdvanceMs, advance])

  // Optional time limit.
  useEffect(() => {
    if (round.phase !== 'asking' || !s.timerSeconds || !q || heatmap) return
    const t = setTimeout(() => {
      if (s.sound) buzz()
      const ms = finish(false)
      if (q.mode === 'name') record(posKey(q.pos), false, ms)
      if (q.mode === 'find') positionsOnString(s, q.string, q.pc).forEach((p) => record(posKey(p), false, ms))
      if (q.mode === 'findAll')
        q.targets
          .filter((t) => !round.found.some((f) => posKey(f) === posKey(t)))
          .forEach((p) => record(posKey(p), false, ms))
      setRound((r) => ({ ...r, phase: 'timeout' }))
    }, Math.max(0, round.askedAt + s.timerSeconds * 1000 - performance.now()))
    return () => clearTimeout(t)
  }, [round.phase, round.askedAt, round.found, s, q, finish, record, heatmap])

  const answerName = useCallback(
    (pc: PitchClass) => {
      if (!q || q.mode !== 'name' || round.phase !== 'asking') return
      const correct = pc === q.pc
      if (round.mistakes === 0) {
        const ms = correct ? finish(true) : finish(false)
        record(posKey(q.pos), correct, ms)
      }
      if (correct) {
        if (s.sound) pluck(noteAt(s.tuning, q.pos.string, q.pos.fret))
        setRound((r) => ({ ...r, phase: 'solved' }))
      } else {
        if (s.sound) buzz()
        setRound((r) => ({ ...r, mistakes: r.mistakes + 1, wrongNames: [...r.wrongNames, pc] }))
      }
    },
    [q, round.phase, round.mistakes, finish, record, s.sound, s.tuning],
  )

  const pickSpot = useCallback(
    (string: number, fret: number) => {
      if (!q || q.mode === 'name' || round.phase !== 'asking') return
      const midi = noteAt(s.tuning, string, fret)
      const pc = pcOf(midi)
      const pos = { string, fret }
      if (s.sound) pluck(midi)

      if (q.mode === 'find') {
        const correct = string === q.string && pc === q.pc
        if (round.mistakes === 0) {
          const ms = finish(correct)
          positionsOnString(s, q.string, q.pc).forEach((p) =>
            record(posKey(p), correct, ms),
          )
        }
        if (correct) setRound((r) => ({ ...r, phase: 'solved', hit: pos }))
        else setRound((r) => ({ ...r, mistakes: r.mistakes + 1, wrongSpots: [...r.wrongSpots, pos] }))
        return
      }

      // findAll
      const isTarget = q.targets.some((t) => posKey(t) === posKey(pos))
      if (!isTarget) {
        setRound((r) => ({ ...r, mistakes: r.mistakes + 1, wrongSpots: [...r.wrongSpots, pos] }))
        return
      }
      if (round.found.some((f) => posKey(f) === posKey(pos))) return
      const found = [...round.found, pos]
      if (found.length === q.targets.length) {
        const ok = round.mistakes === 0
        const ms = finish(ok)
        q.targets.forEach((t) => record(posKey(t), ok, ms / q.targets.length))
        setRound((r) => ({ ...r, found, phase: 'solved' }))
      } else {
        setRound((r) => ({ ...r, found }))
      }
    },
    [q, round.phase, round.mistakes, round.found, s, finish, record],
  )

  const pool = notePool(s)

  // Keyboard: A–G answers (Shift = sharp), Space/Enter = next.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement) return
      if ((e.key === ' ' || e.key === 'Enter') && round.phase !== 'asking') {
        e.preventDefault()
        advance()
        return
      }
      const letter = e.key.toUpperCase()
      const base = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }[letter]
      if (base === undefined || e.ctrlKey || e.metaKey || e.altKey) return
      answerName((base + (e.shiftKey ? 1 : 0)) % 12)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [answerName, advance, round.phase])

  const labelFor = useCallback(
    (p: Position) => noteName(pcOf(noteAt(s.tuning, p.string, p.fret)), s.accidentals === 'both' ? 'sharps' : s.accidentals),
    [s.tuning, s.accidentals],
  )

  const markers = useMemo<Marker[]>(() => {
    if (heatmap) {
      return candidates(s).map((p) => {
        const st = stats[posKey(p)]
        const acc = st && st.attempts ? st.correct / st.attempts : null
        // red (0) → amber → green (1)
        const fill = acc === null ? '#5a5f6e' : `hsl(${Math.round(acc * 125)} 70% 42%)`
        return { ...p, kind: 'reveal', label: labelFor(p), fill }
      })
    }
    if (!q) return []
    const out: Marker[] = []
    const done = round.phase !== 'asking'
    const revealPc = (pc: PitchClass) => {
      for (let string = 0; string < s.tuning.length; string++)
        for (let fret = 0; fret <= s.fretCount; fret++)
          if (pcOf(noteAt(s.tuning, string, fret)) === pc) out.push({ string, fret, kind: 'reveal', label: labelFor({ string, fret }) })
    }
    if (done && s.revealAllAfterAnswer) revealPc(q.pc)

    if (q.mode === 'name') {
      out.push({
        ...q.pos,
        kind: round.phase === 'solved' ? 'correct' : round.phase === 'timeout' ? 'wrong' : 'target',
        label: done ? labelFor(q.pos) : undefined,
      })
    } else {
      round.wrongSpots.forEach((p) => out.push({ ...p, kind: 'wrong', label: labelFor(p) }))
      if (q.mode === 'find') {
        if (round.hit) out.push({ ...round.hit, kind: 'correct', label: labelFor(round.hit) })
        if (round.phase === 'timeout')
          positionsOnString(s, q.string, q.pc).forEach((p) => out.push({ ...p, kind: 'correct', label: labelFor(p) }))
      } else {
        round.found.forEach((p) => out.push({ ...p, kind: done ? 'correct' : 'found', label: labelFor(p) }))
        if (round.phase === 'timeout')
          q.targets
            .filter((t) => !round.found.some((f) => posKey(f) === posKey(t)))
            .forEach((p) => out.push({ ...p, kind: 'wrong', label: labelFor(p) }))
      }
    }
    return out
  }, [heatmap, s, stats, q, round, labelFor])

  const stringLabels = s.tuning.map((_, i) => stringLabel(s.tuning, i, s.accidentals).split(' ')[0])
  const pct = session.answered ? Math.round((session.correct / session.answered) * 100) : 0
  const avg = session.answered ? (session.totalMs / session.answered / 1000).toFixed(1) : '–'

  let prompt: React.ReactNode = 'No positions match your settings. Widen the fret range, strings or notes.'
  if (heatmap) prompt = 'Your accuracy by position (green = strong, red = weak, grey = not practised yet)'
  else if (q?.mode === 'name')
    prompt = (
      <>
        What note is this? <span className="sub">string {s.tuning.length - q.pos.string}, fret {q.pos.fret}</span>
      </>
    )
  else if (q?.mode === 'find')
    prompt = (
      <>
        Find <b className="big">{q.prompt}</b> on string {stringLabel(s.tuning, q.string, s.accidentals)}
      </>
    )
  else if (q?.mode === 'findAll')
    prompt = (
      <>
        Find every <b className="big">{q.prompt}</b>{' '}
        <span className="sub">
          {round.found.length} / {q.targets.length} found
        </span>
      </>
    )

  return (
    <div className={`app ${settingsOpen ? 'with-settings' : ''}`}>
      <header>
        <h1>
          <span className="logo">𝄞</span> Fretboard Trainer
        </h1>
        <div className="stats-bar">
          <span title="Correct on first try">
            <b>{session.correct}</b>/{session.answered} <small>{pct}%</small>
          </span>
          <span title="Current streak (best)">
            🔥 <b>{session.streak}</b> <small>best {session.best}</small>
          </span>
          <span title="Average answer time">
            ⏱ <b>{avg}</b>
            <small>s</small>
          </span>
          <button className="ghost" onClick={() => setSession(emptySession)} title="Reset session score">
            ↺
          </button>
        </div>
        <div className="header-actions">
          <button className={heatmap ? 'on' : ''} onClick={() => setHeatmap((h) => !h)}>
            Heatmap
          </button>
          <button className={settingsOpen ? 'on' : ''} onClick={() => setSettingsOpen((o) => !o)}>
            ⚙ Settings
          </button>
        </div>
      </header>

      <main>
        <div className="prompt" aria-live="polite">
          {prompt}
          {round.phase === 'timeout' && !heatmap && <span className="timeout"> Time's up</span>}
        </div>
        {s.timerSeconds > 0 && round.phase === 'asking' && q && !heatmap && (
          <div className="timer" key={round.askedAt} style={{ animationDuration: `${s.timerSeconds}s` }} />
        )}

        <div className="board-wrap">
          <Fretboard
            stringCount={s.tuning.length}
            fretCount={s.fretCount}
            minFret={s.minFret}
            maxFret={s.maxFret}
            activeStrings={s.strings}
            markers={markers}
            leftHanded={s.leftHanded}
            lowStringOnTop={s.lowStringOnTop}
            showFretNumbers={s.showFretNumbers}
            showInlays={s.showInlays}
            stringLabels={stringLabels}
            onPick={!heatmap && q && q.mode !== 'name' ? pickSpot : undefined}
          />
        </div>

        {!heatmap && q?.mode === 'name' && (
          <div className="answers">
            {pool.map((pc) => (
              <button
                key={pc}
                className={
                  round.wrongNames.includes(pc)
                    ? 'wrong'
                    : round.phase !== 'asking' && pc === q.pc
                      ? 'correct'
                      : ''
                }
                disabled={round.phase !== 'asking' || round.wrongNames.includes(pc)}
                onClick={() => answerName(pc)}
              >
                {noteName(pc, s.accidentals)}
              </button>
            ))}
          </div>
        )}

        <div className="footer-row">
          {!heatmap && (
            <button className="primary" onClick={advance}>
              {round.phase === 'asking' ? 'Skip' : 'Next'} <kbd>Space</kbd>
            </button>
          )}
          {!heatmap && q?.mode === 'name' && (
            <span className="hint">
              Keys: <kbd>A</kbd>–<kbd>G</kbd> answer, <kbd>Shift</kbd>+letter for ♯
            </span>
          )}
          {!heatmap && q && q.mode !== 'name' && <span className="hint">Click the fretboard. Wrong picks show what you hit.</span>}
        </div>
      </main>

      {settingsOpen && (
        <aside>
          <SettingsPanel settings={s} update={update} reset={reset} clearStats={clear} />
        </aside>
      )}
    </div>
  )
}
