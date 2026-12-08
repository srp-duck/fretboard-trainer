import { useCallback, useEffect, useRef, useState } from 'react'
import Fretboard, { type Dot } from './Fretboard'
import { G, boardWidth, centerY, column } from './geometry'
import { ALL_PCS, NATURALS, STANDARD_GUITAR, noteColor, noteName, pcAt, pcOf, stringName, type PitchClass } from './music'
import { DEFAULT_INPUT, isDone, key, newRound, notePool, samePos, type InputMethod, type Mode, type Pos, type Round, type Settings } from './quiz'
import './App.css'

const TUNING = STANDARD_GUITAR.tuning
const FRET_COUNT = 12

const MODES: { group: string; items: { mode: Mode; label: string }[] }[] = [
  {
    group: 'Select note',
    items: [
      { mode: 'select-string', label: 'per string' },
      { mode: 'select-fret', label: 'per fret' },
      { mode: 'select-board', label: 'complete board' },
    ],
  },
  {
    group: 'Identify note',
    items: [
      { mode: 'identify-single', label: 'single note' },
      { mode: 'identify-fret', label: 'per fret' },
    ],
  },
]

const TITLES: Record<Mode, string> = {
  'select-string': 'Select note per string',
  'select-fret': 'Select note per fret',
  'select-board': 'Select note on the complete board',
  'identify-single': 'Identify single note',
  'identify-fret': 'Identify note per fret',
}

const DEFAULT_SETTINGS: Settings = { notes: NATURALS, minFret: 0, maxFret: 12, sharps: false, input: {} }
const STORE = 'fretboard-trainer.v3'
const NAV_STORE = 'fretboard-trainer.nav-open'

function loadSaved(): { mode: Mode; settings: Settings } {
  try {
    const saved = JSON.parse(localStorage.getItem(STORE) ?? 'null')
    if (saved?.mode && saved?.settings) return { mode: saved.mode, settings: { ...DEFAULT_SETTINGS, ...saved.settings } }
  } catch {
    /* ignore */
  }
  return { mode: 'identify-single', settings: DEFAULT_SETTINGS }
}

function NoteChip({ pc, sharps }: { pc: PitchClass; sharps: boolean }) {
  const c = noteColor(pc)
  return (
    <span className="note-chip" style={{ background: c.fill, borderColor: c.border }}>
      {noteName(pc, sharps)}
    </span>
  )
}

const ICONS = {
  menu: 'M4 7h16M4 12h16M4 17h16',
  collapse: 'M15 6l-6 6 6 6',
  close: 'M6 6l12 12M18 6L6 18',
}

/** Stroke icons drawn as SVG so they sit exactly centred in every browser. */
function Icon({ name }: { name: keyof typeof ICONS }) {
  return (
    <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      <path d={ICONS[name]} />
    </svg>
  )
}

interface Overlay {
  target: Pos
  correctPc: PitchClass | null
}

export default function App() {
  const [initial] = useState(loadSaved)
  const [mode, setMode] = useState<Mode>(initial.mode)
  const [settings, setSettings] = useState<Settings>(initial.settings)
  const [round, setRound] = useState<Round | null>(() => newRound(initial.mode, TUNING, initial.settings, null))
  const [score, setScore] = useState({ correct: 0, wrong: 0 })
  const [feedback, setFeedback] = useState<'correct' | 'wrong' | null>(null)
  const [overlay, setOverlay] = useState<Overlay | null>(null)
  // Button input for "select note on the complete board": string and fret picked separately.
  const [selString, setSelString] = useState<number | null>(null)
  const [selFret, setSelFret] = useState<number | null>(null)
  const scrollRef = useRef<HTMLDivElement>(null)
  const [navOpen, setNavOpen] = useState(() => {
    const saved = localStorage.getItem(NAV_STORE)
    return saved === null ? window.innerWidth > 760 : saved === '1'
  })
  useEffect(() => {
    localStorage.setItem(NAV_STORE, navOpen ? '1' : '0')
  }, [navOpen])

  useEffect(() => {
    localStorage.setItem(STORE, JSON.stringify({ mode, settings }))
  }, [mode, settings])

  const start = useCallback((m: Mode, s: Settings, prev: Round | null) => {
    setRound(newRound(m, TUNING, s, prev))
    setFeedback(null)
    setOverlay(null)
    setSelString(null)
    setSelFret(null)
  }, [])

  const changeMode = (m: Mode) => {
    setMode(m)
    start(m, settings, null)
  }
  const changeSettings = (patch: Partial<Settings>) => {
    const s = { ...settings, ...patch }
    setSettings(s)
    start(mode, s, round)
  }
  const next = () => start(mode, settings, round)

  const mark = (ok: boolean) => {
    setScore((x) => (ok ? { ...x, correct: x.correct + 1 } : { ...x, wrong: x.wrong + 1 }))
    setFeedback(ok ? 'correct' : 'wrong')
  }

  const pool = notePool(settings)
  const input: InputMethod = settings.input?.[mode] ?? DEFAULT_INPUT[mode]
  const perFret = mode === 'identify-fret' || mode === 'select-fret'
  const nn = (pc: PitchClass) => noteName(pc, settings.sharps)
  const done = round ? isDone(round) : false

  // Identify: answer for a target position.
  const guess = (target: Pos, pc: PitchClass) => {
    if (!round || round.kind !== 'identify') return
    const k = key(target)
    if (round.solved.includes(k)) return
    const ok = pcAt(TUNING, target.string, target.fret) === pc
    mark(ok)
    if (ok) {
      if (input === 'board') setOverlay({ target, correctPc: pc })
      else setRound({ ...round, solved: [...round.solved, k] })
    } else {
      setRound({ ...round, wrong: { ...round.wrong, [k]: [...(round.wrong[k] ?? []), pc] } })
    }
  }

  // Per-fret overlay: show the right answer in green for 200 ms, then close and reveal the note.
  useEffect(() => {
    if (!overlay || overlay.correctPc === null) return
    const t = setTimeout(() => {
      setRound((r) => (r && r.kind === 'identify' ? { ...r, solved: [...r.solved, key(overlay.target)] } : r))
      setOverlay(null)
    }, 200)
    return () => clearTimeout(t)
  }, [overlay])

  // Select: click on the board.
  const pick = (string: number, fret: number) => {
    if (!round || round.kind !== 'select' || done) return
    const p = { string, fret }
    if (round.found.some((x) => samePos(x, p)) || round.wrong.some((x) => samePos(x, p))) return
    if (round.targets.some((t) => samePos(t, p))) {
      mark(true)
      setRound({ ...round, found: [...round.found, p] })
    } else {
      mark(false)
      setRound({ ...round, wrong: [...round.wrong, p] })
    }
  }

  // Enter / Space moves on once the round is done.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.key === 'Enter' || e.key === ' ') && done && !(e.target instanceof HTMLButtonElement)) {
        e.preventDefault()
        start(mode, settings, round)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [done, mode, settings, round, start])

  // ----- what to draw -----
  const dots: Dot[] = []
  let prompt: React.ReactNode = 'No notes match your settings. Pick more notes or widen the fret range.'
  let highlightFret: number | undefined
  let highlightString: number | undefined
  let canPick: ((s: number, f: number) => boolean) | undefined

  // Identify with buttons: answer one position at a time, top string first.
  const activeTarget =
    round?.kind === 'identify' && input === 'buttons'
      ? ([...round.targets].sort((a, b) => b.string - a.string).find((t) => !round.solved.includes(key(t))) ?? null)
      : null

  if (round?.kind === 'identify') {
    for (const t of round.targets) {
      const solved = round.solved.includes(key(t))
      dots.push({
        ...t,
        state: solved ? 'correct' : 'question',
        label: solved ? nn(pcAt(TUNING, t.string, t.fret)) : '?',
        active: round.targets.length > 1 && activeTarget !== null && samePos(t, activeTarget),
        onClick:
          input === 'board' && !solved && !overlay?.correctPc ? () => setOverlay({ target: t, correctPc: null }) : undefined,
      })
    }
    const count = (
      <span className="muted">
        {round.solved.length}/{round.targets.length}
      </span>
    )
    if (round.mode === 'identify-fret') highlightFret = round.fret
    if (input === 'board') {
      prompt =
        round.mode === 'identify-fret' ? (
          <>
            Tap each <span className="q">?</span> on fret {round.fret} and name the note {count}
          </>
        ) : (
          <>
            Tap the <span className="q">?</span> and name the note
          </>
        )
    } else {
      const t = activeTarget ?? round.targets[0]
      prompt =
        round.mode === 'identify-fret' ? (
          <>
            Fret {round.fret}: which note is on the {stringName(TUNING, t.string)}? {count}
          </>
        ) : (
          <>
            Which note is this? <span className="muted">{stringName(TUNING, t.string)}, fret {t.fret}</span>
          </>
        )
    }
  }

  if (round?.kind === 'select') {
    round.found.forEach((p) => dots.push({ ...p, state: 'correct', label: nn(round.pc) }))
    round.wrong.forEach((p) => dots.push({ ...p, state: 'wrong', label: nn(pcAt(TUNING, p.string, p.fret)) }))
    const taken = (s: number, f: number) => dots.some((d) => d.string === s && d.fret === f)
    const inRange = (f: number) => f >= settings.minFret && f <= settings.maxFret
    const progress =
      round.targets.length > 1 ? (
        <span className="muted">
          {round.found.length}/{round.targets.length} found
        </span>
      ) : null
    if (round.mode === 'select-string') {
      highlightString = round.string
      canPick = (s, f) => !done && s === round.string && inRange(f) && !taken(s, f)
      prompt = (
        <>
          Find <NoteChip pc={round.pc} sharps={settings.sharps} /> on the {stringName(TUNING, round.string)}
        </>
      )
    } else if (round.mode === 'select-fret') {
      highlightFret = round.fret
      canPick = (s, f) => !done && f === round.fret && !taken(s, f)
      prompt = (
        <>
          Find <NoteChip pc={round.pc} sharps={settings.sharps} /> on fret {round.fret} {progress}
        </>
      )
    } else {
      canPick = (s, f) => !done && inRange(f) && !taken(s, f)
      prompt = (
        <>
          Find every <NoteChip pc={round.pc} sharps={settings.sharps} /> {progress}
        </>
      )
    }
  }

  if (input === 'buttons') canPick = () => false

  // Overlay position: beside the column, flipped to the left near the end of the board.
  let overlayEl: React.ReactNode = null
  if (overlay && round?.kind === 'identify') {
    const t = overlay.target
    const wrong = round.wrong[key(t)] ?? []
    const popW = 236
    const popH = 66 + Math.ceil(pool.length / 4) * 50
    const col = column(t.fret)
    const width = boardWidth(FRET_COUNT)
    const left = col.right + 10 + popW > width ? col.left - 10 - popW : col.right + 10
    const maxTop = TUNING.length * G.row + G.numbers - popH
    const top = Math.max(0, Math.min(maxTop, centerY(t.string, TUNING.length) - popH / 2))
    overlayEl = (
      <div className="note-popover" style={{ left, top, width: popW }} role="dialog" aria-label="Choose the note">
        <div className="popover-head">
          <span>
            {stringName(TUNING, t.string)}, fret {t.fret}
          </span>
          <button className="close" onClick={() => setOverlay(null)} aria-label="Close">
            <Icon name="close" />
          </button>
        </div>
        <div className="popover-notes">
          {pool.map((pc) => (
            <button
              key={pc}
              className={`answer ${overlay.correctPc === pc ? 'correct' : wrong.includes(pc) ? 'wrong' : ''}`}
              disabled={overlay.correctPc !== null || wrong.includes(pc)}
              onClick={() => guess(t, pc)}
            >
              {nn(pc)}
            </button>
          ))}
        </div>
      </div>
    )
  }

  // On narrow screens, bring the part of the board the question is about into view.
  const questionTargets = round?.targets
  const focusFret =
    round?.kind === 'identify' ? round.fret : round?.kind === 'select' && round.mode === 'select-fret' ? round.fret : null
  useEffect(() => {
    const el = scrollRef.current
    if (!el) return
    if (focusFret === null) {
      el.scrollTo({ left: 0, behavior: 'smooth' })
      return
    }
    const c = column(focusFret)
    el.scrollTo({ left: Math.max(0, (c.left + c.right) / 2 - el.clientWidth / 2), behavior: 'smooth' })
  }, [questionTargets, focusFret])

  const activeWrong = activeTarget && round?.kind === 'identify' ? (round.wrong[key(activeTarget)] ?? []) : []
  const lastSolved =
    round?.kind === 'identify' && input === 'buttons' && !activeTarget && round.targets.length === 1 ? round.targets[0] : null

  // Select with buttons: which frets / strings can still be tried.
  const fretChoices = Array.from({ length: settings.maxFret - settings.minFret + 1 }, (_, i) => settings.minFret + i)
  const stringChoices = TUNING.map((_, i) => i).reverse()
  const tried = (s: number, f: number) =>
    round?.kind === 'select' && [...round.found, ...round.wrong].some((p) => p.string === s && p.fret === f)
  const pickerState = (s: number, f: number) => {
    if (round?.kind !== 'select') return ''
    if (round.found.some((p) => p.string === s && p.fret === f)) return 'correct'
    if (round.wrong.some((p) => p.string === s && p.fret === f)) return 'wrong'
    return ''
  }
  const pickBoard = (s: number | null, f: number | null) => {
    if (s !== null && f !== null) {
      pick(s, f)
      setSelString(null)
      setSelFret(null)
    } else {
      setSelString(s)
      setSelFret(f)
    }
  }


  return (
    <div className={`app ${navOpen ? '' : 'nav-collapsed'}`}>
      <nav className={`modes ${navOpen ? '' : 'collapsed'}`}>
        <div className="brand-row">
          <button
            className="nav-toggle"
            onClick={() => setNavOpen((o) => !o)}
            aria-expanded={navOpen}
            aria-label={navOpen ? 'Hide navigation' : 'Show navigation'}
            title={navOpen ? 'Hide navigation' : 'Show navigation'}
          >
            <Icon name={navOpen ? 'collapse' : 'menu'} />
          </button>
          <div className="brand">Fretboard Trainer</div>
        </div>
        {navOpen &&
          MODES.map((g) => (
          <div key={g.group} className="mode-group">
            <h2>{g.group}</h2>
            <div className="mode-items">
              {g.items.map((it) => (
                <button key={it.mode} className={`pill ${mode === it.mode ? 'on' : ''}`} onClick={() => changeMode(it.mode)}>
                  {it.label}
                </button>
              ))}
            </div>
          </div>
          ))}
      </nav>

      <main>
        <div className="title-row">
          <h1>{TITLES[mode]}</h1>
          <div className={`feedback ${perFret ? 'none' : (feedback ?? 'none')}`} aria-live="polite">
            {feedback === 'correct' ? 'Correct ✓' : feedback === 'wrong' ? 'Wrong ✗' : ''}
          </div>
        </div>

        <p className="prompt">{prompt}</p>

        <div className="board-scroll" ref={scrollRef}>
          <Fretboard
            tuning={TUNING}
            fretCount={FRET_COUNT}
            minFret={settings.minFret}
            maxFret={settings.maxFret}
            dots={dots}
            highlightFret={highlightFret}
            highlightString={highlightString}
            canPick={canPick}
            onPick={round?.kind === 'select' ? pick : undefined}
          >
            {overlayEl}
          </Fretboard>
        </div>

        <div className="score-row">
          <span>
            Correct: <b className="good">{score.correct}</b>
          </span>
          <span>
            False: <b className="bad">{score.wrong}</b>
          </span>
          <button className="pill reset" onClick={() => setScore({ correct: 0, wrong: 0 })} title="Reset counters">
            ↺
          </button>
          <button className="pill next" disabled={!done} onClick={next}>
            Next →
          </button>
        </div>

        {round?.kind === 'identify' && input === 'buttons' && (activeTarget || lastSolved) && (
          <div className="answers">
            {pool.map((pc) => {
              const t = activeTarget ?? lastSolved!
              const solvedHere = !activeTarget
              const isAnswer = pcAt(TUNING, t.string, t.fret) === pc
              return (
                <button
                  key={pc}
                  className={`answer ${solvedHere && isAnswer ? 'correct' : activeWrong.includes(pc) ? 'wrong' : ''}`}
                  disabled={solvedHere || activeWrong.includes(pc)}
                  onClick={() => guess(t, pc)}
                >
                  {nn(pc)}
                </button>
              )
            })}
          </div>
        )}

        {round?.kind === 'select' && input === 'buttons' && (
          <div className="picker">
            {round.mode !== 'select-string' && (
              <div className="picker-row">
                <span className="picker-label">String</span>
                <div className="picker-buttons">
                  {stringChoices.map((s) => {
                    const dup = TUNING.filter((m) => pcOf(m) === pcOf(TUNING[s])).length > 1
                    const label = `${dup ? (s === 0 ? 'low ' : 'high ') : ''}${nn(pcOf(TUNING[s]))}`
                    if (round.mode === 'select-fret')
                      return (
                        <button
                          key={s}
                          className={`answer ${pickerState(s, round.fret)}`}
                          disabled={done || tried(s, round.fret)}
                          onClick={() => pick(s, round.fret)}
                        >
                          {label}
                        </button>
                      )
                    return (
                      <button
                        key={s}
                        className={`answer ${selString === s ? 'selected' : ''}`}
                        disabled={done}
                        onClick={() => pickBoard(selString === s ? null : s, selFret)}
                      >
                        {label}
                      </button>
                    )
                  })}
                </div>
              </div>
            )}
            {round.mode !== 'select-fret' && (
              <div className="picker-row">
                <span className="picker-label">Fret</span>
                <div className="picker-buttons frets">
                  {fretChoices.map((f) => {
                    if (round.mode === 'select-string')
                      return (
                        <button
                          key={f}
                          className={`answer ${pickerState(round.string, f)}`}
                          disabled={done || tried(round.string, f)}
                          onClick={() => pick(round.string, f)}
                        >
                          {f}
                        </button>
                      )
                    return (
                      <button
                        key={f}
                        className={`answer ${selFret === f ? 'selected' : ''}`}
                        disabled={done || (selString !== null && tried(selString, f))}
                        onClick={() => pickBoard(selString, selFret === f ? null : f)}
                      >
                        {f}
                      </button>
                    )
                  })}
                </div>
              </div>
            )}
            {round.mode === 'select-board' && !done && (
              <p className="muted picker-hint">Pick a string and a fret.</p>
            )}
          </div>
        )}

        <section className="settings">
          <div className="setting">
            <span className="setting-label">Answer with</span>
            <div className="segmented" role="radiogroup" aria-label="Answer with">
              {(
                [
                  ['board', 'Fretboard'],
                  ['buttons', mode.startsWith('select') ? 'String & fret' : 'Note buttons'],
                ] as const
              ).map(([value, label]) => (
                <button
                  key={value}
                  role="radio"
                  aria-checked={input === value}
                  className={input === value ? 'on' : ''}
                  onClick={() => changeSettings({ input: { ...settings.input, [mode]: value } })}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
          <div className="setting">
            <span className="setting-label">Notes</span>
            <div className="chips">
              {ALL_PCS.map((pc) => {
                const on = settings.notes.includes(pc)
                return (
                  <button
                    key={pc}
                    className={`note-toggle ${on ? 'on' : ''}`}
                    aria-pressed={on}
                    onClick={() => {
                      const notes = on ? settings.notes.filter((x) => x !== pc) : [...settings.notes, pc]
                      if (notes.length) changeSettings({ notes })
                    }}
                  >
                    {nn(pc)}
                  </button>
                )
              })}
            </div>
          </div>
          <div className="setting">
            <span className="setting-label">Frets</span>
            <select
              value={settings.minFret}
              onChange={(e) => changeSettings({ minFret: +e.target.value, maxFret: Math.max(+e.target.value, settings.maxFret) })}
              aria-label="Lowest fret"
            >
              {Array.from({ length: FRET_COUNT + 1 }, (_, f) => (
                <option key={f}>{f}</option>
              ))}
            </select>
            <span className="muted">–</span>
            <select
              value={settings.maxFret}
              onChange={(e) => changeSettings({ maxFret: +e.target.value, minFret: Math.min(+e.target.value, settings.minFret) })}
              aria-label="Highest fret"
            >
              {Array.from({ length: FRET_COUNT + 1 }, (_, f) => (
                <option key={f}>{f}</option>
              ))}
            </select>
          </div>
          <div className="setting">
            <span className="setting-label">Accidentals</span>
            <div className="segmented" role="radiogroup" aria-label="Accidentals">
              <button role="radio" aria-checked={!settings.sharps} className={!settings.sharps ? 'on' : ''} onClick={() => setSettings({ ...settings, sharps: false })}>
                ♭ Flats
              </button>
              <button role="radio" aria-checked={settings.sharps} className={settings.sharps ? 'on' : ''} onClick={() => setSettings({ ...settings, sharps: true })}>
                ♯ Sharps
              </button>
            </div>
          </div>
        </section>
      </main>
    </div>
  )
}
