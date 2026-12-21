import { useCallback, useEffect, useRef, useState } from 'react'
import Fretboard, { type Dot } from './Fretboard'
import FreePractice from './FreePractice'
import { ChordsQuiz, ScalesQuiz } from './TheoryQuiz'
import IntervalQuiz, { type IntervalSpeed } from './IntervalQuiz'
import StrummingPractice from './StrummingPractice'
import type { StrumDensity } from './strumming'
import { CHORD_TYPES, INTERVALS, INTERVAL_DIRECTIONS, SCALE_TYPES, midiName, rootLabel } from './theory'
import { GAME_LENGTH, clearGames, loadGames, saveGame, type GameResult } from './games'
import { G, boardWidth, centerY, column } from './geometry'
import { ALL_PCS, NATURALS, STANDARD_GUITAR, noteColor, noteName, pcAt, pcOf, stringName, type PitchClass } from './music'
import { isDone, key, manualRows, newRound, notePool, samePos, type InputMethod, type Mode, type Pos, type Round, type Settings } from './quiz'
import TimerRing from './TimerRing'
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

const THEORY: typeof MODES = [
  { group: 'Music theory', items: [{ mode: 'scales', label: 'scales' }, { mode: 'chords', label: 'chords' }] },
  { group: 'Ear training', items: [{ mode: 'intervals', label: 'intervals' }] },
  { group: 'Rhythm', items: [{ mode: 'strumming', label: 'strumming patterns' }] },
]

/** Notes the ear-training range can span: low E on the guitar up to E5 (high E string, fret 12). */
const EAR_NOTES = Array.from({ length: 76 - 40 + 1 }, (_, i) => 40 + i)

const TITLES: Record<Mode, string> = {
  'select-string': 'Select note per string',
  'select-fret': 'Select note per fret',
  'select-board': 'Select note on the complete board',
  'identify-single': 'Identify single note',
  'identify-fret': 'Identify note per fret',
  free: 'Free practise',
  scales: 'Scales',
  chords: 'Chords',
  intervals: 'Intervals by ear',
  strumming: 'Strumming pattern practise',
}

const DEFAULT_SETTINGS: Settings = { notes: NATURALS, minFret: 0, maxFret: 12, sharps: false, input: {}, fretOrder: 'random', scaleTypes: ['major'], scaleRoots: NATURALS, chordTypes: ['major', 'maj7', 'sus2', 'sus4'], chordRoots: NATURALS, intervals: [3, 4, 5, 7, 12], intervalDirections: ['ascending'], intervalLow: 40, intervalHigh: 64, intervalSpeed: 'normal', intervalAutoplay: true, strumBpm: 80, strumSubdivision: 8, strumDensity: 'medium', strumCountIn: 1, strumRepeat: 2, strumClick: true, strumStartOnOne: true }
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
  game: 'M6 11h4M8 9v4M15 12h.01M18 10h.01M17.3 5H6.7a4 4 0 0 0-3.9 3.2L1.7 14a3 3 0 0 0 5.4 2.2L9 14h6l1.9 2.2A3 3 0 0 0 22.3 14l-1.1-5.8A4 4 0 0 0 17.3 5z',
  cog: 'M12 15.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z',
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

/** Settings for a music theory quiz: which types (scales or chords) and which root notes. */
function TheorySettings<T extends string>(p: {
  label: string
  types: { id: T; label: string }[]
  chosen: T[]
  roots: PitchClass[]
  onTypes: (t: T[]) => void
  onRoots: (r: PitchClass[]) => void
  note: string
}) {
  return (
    <>
      <div className="setting">
        <span className="setting-label">{p.label}</span>
        <div className="chips">
          {p.types.map(({ id, label }) => {
            const on = p.chosen.includes(id)
            return (
              <button
                key={id}
                className={`note-toggle word-toggle ${on ? 'on' : ''}`}
                aria-pressed={on}
                onClick={() => {
                  const next = on ? p.chosen.filter((x) => x !== id) : p.types.map((t) => t.id).filter((t) => t === id || p.chosen.includes(t))
                  if (next.length) p.onTypes(next)
                }}
              >
                {label}
              </button>
            )
          })}
        </div>
      </div>
      <div className="setting">
        <span className="setting-label">Root notes</span>
        <div className="chips">
          {ALL_PCS.map((pc) => {
            const on = p.roots.includes(pc)
            return (
              <button
                key={pc}
                className={`note-toggle ${on ? 'on' : ''}`}
                aria-pressed={on}
                onClick={() => {
                  const next = on ? p.roots.filter((x) => x !== pc) : [...p.roots, pc].sort((a, b) => a - b)
                  if (next.length) p.onRoots(next)
                }}
              >
                {rootLabel(pc)}
              </button>
            )
          })}
        </div>
      </div>
      <p className="muted setting-note">{p.note}</p>
    </>
  )
}

/** Settings for the ear-training interval quiz. */
function IntervalSettings({ settings, onChange }: { settings: Settings; onChange: (patch: Partial<Settings>) => void }) {
  const toggle = <T,>(list: T[], all: T[], x: T) => (list.includes(x) ? list.filter((y) => y !== x) : all.filter((y) => y === x || list.includes(y)))
  return (
    <>
      <div className="setting">
        <span className="setting-label">Intervals</span>
        <div className="chips">
          {INTERVALS.map((i) => {
            const on = settings.intervals.includes(i.semitones)
            return (
              <button
                key={i.semitones}
                className={`note-toggle word-toggle ${on ? 'on' : ''}`}
                aria-pressed={on}
                title={i.name}
                onClick={() => {
                  const intervals = toggle(settings.intervals, INTERVALS.map((x) => x.semitones), i.semitones)
                  if (intervals.length) onChange({ intervals })
                }}
              >
                {i.short}
              </button>
            )
          })}
          <button className="link-button" onClick={() => onChange({ intervals: INTERVALS.map((i) => i.semitones) })}>
            All
          </button>
        </div>
      </div>
      <div className="setting">
        <span className="setting-label">Direction</span>
        <div className="chips">
          {INTERVAL_DIRECTIONS.map(({ id, label }) => {
            const on = settings.intervalDirections.includes(id)
            return (
              <button
                key={id}
                className={`note-toggle word-toggle ${on ? 'on' : ''}`}
                aria-pressed={on}
                onClick={() => {
                  const intervalDirections = toggle(settings.intervalDirections, INTERVAL_DIRECTIONS.map((d) => d.id), id)
                  if (intervalDirections.length) onChange({ intervalDirections })
                }}
              >
                {label}
              </button>
            )
          })}
        </div>
      </div>
      <div className="setting">
        <span className="setting-label">Note range</span>
        <select
          value={settings.intervalLow}
          onChange={(e) => onChange({ intervalLow: +e.target.value, intervalHigh: Math.max(+e.target.value, settings.intervalHigh) })}
          aria-label="Lowest note"
        >
          {EAR_NOTES.map((m) => (
            <option key={m} value={m}>
              {midiName(m)}
            </option>
          ))}
        </select>
        <span className="muted">–</span>
        <select
          value={settings.intervalHigh}
          onChange={(e) => onChange({ intervalHigh: +e.target.value, intervalLow: Math.min(+e.target.value, settings.intervalLow) })}
          aria-label="Highest note"
        >
          {EAR_NOTES.map((m) => (
            <option key={m} value={m}>
              {midiName(m)}
            </option>
          ))}
        </select>
      </div>
      <div className="setting">
        <span className="setting-label">Speed</span>
        <div className="segmented" role="radiogroup" aria-label="Speed">
          {(
            [
              ['slow', 'Slow'],
              ['normal', 'Normal'],
              ['fast', 'Fast'],
            ] as [IntervalSpeed, string][]
          ).map(([value, label]) => (
            <button
              key={value}
              role="radio"
              aria-checked={settings.intervalSpeed === value}
              className={settings.intervalSpeed === value ? 'on' : ''}
              onClick={() => onChange({ intervalSpeed: value })}
            >
              {label}
            </button>
          ))}
        </div>
      </div>
      <div className="setting">
        <span className="setting-label">Auto-play</span>
        <div className="segmented" role="radiogroup" aria-label="Auto-play">
          {(
            [
              [true, 'On'],
              [false, 'Off'],
            ] as const
          ).map(([value, label]) => (
            <button
              key={label}
              role="radio"
              aria-checked={settings.intervalAutoplay === value}
              className={settings.intervalAutoplay === value ? 'on' : ''}
              onClick={() => onChange({ intervalAutoplay: value })}
            >
              {label}
            </button>
          ))}
        </div>
      </div>
      <p className="muted setting-note">
        Both notes stay inside the note range (E2 is the low E string, E4 the high E string open). Auto-play plays each new
        question as soon as it appears.
      </p>
    </>
  )
}

function Segmented<T extends string | number | boolean>({
  label,
  value,
  options,
  onChange,
}: {
  label: string
  value: T
  options: [T, string][]
  onChange: (v: T) => void
}) {
  return (
    <div className="setting">
      <span className="setting-label">{label}</span>
      <div className="segmented" role="radiogroup" aria-label={label}>
        {options.map(([v, text]) => (
          <button key={String(v)} role="radio" aria-checked={value === v} className={value === v ? 'on' : ''} onClick={() => onChange(v)}>
            {text}
          </button>
        ))}
      </div>
    </div>
  )
}

/** Settings for strumming pattern practise (the tempo is set on the page itself). */
function StrummingSettings({ settings, onChange }: { settings: Settings; onChange: (patch: Partial<Settings>) => void }) {
  return (
    <>
      <Segmented<8 | 16>
        label="Grid"
        value={settings.strumSubdivision}
        options={[
          [8, '8th notes'],
          [16, '16th notes'],
        ]}
        onChange={(strumSubdivision) => onChange({ strumSubdivision })}
      />
      <Segmented<StrumDensity>
        label="Strums"
        value={settings.strumDensity}
        options={[
          ['sparse', 'Few'],
          ['medium', 'Medium'],
          ['busy', 'Many'],
        ]}
        onChange={(strumDensity) => onChange({ strumDensity })}
      />
      <Segmented<boolean>
        label="Beat 1"
        value={settings.strumStartOnOne}
        options={[
          [true, 'Always down'],
          [false, 'Random'],
        ]}
        onChange={(strumStartOnOne) => onChange({ strumStartOnOne })}
      />
      <Segmented<number>
        label="Each pattern"
        value={settings.strumRepeat}
        options={[
          [1, '1 bar'],
          [2, '2 bars'],
          [4, '4 bars'],
        ]}
        onChange={(strumRepeat) => onChange({ strumRepeat })}
      />
      <Segmented<number>
        label="Count-in"
        value={settings.strumCountIn}
        options={[
          [0, 'None'],
          [1, '1 bar'],
          [2, '2 bars'],
        ]}
        onChange={(strumCountIn) => onChange({ strumCountIn })}
      />
      <Segmented<boolean>
        label="Metronome"
        value={settings.strumClick}
        options={[
          [true, 'Click'],
          [false, 'Silent'],
        ]}
        onChange={(strumClick) => onChange({ strumClick })}
      />
      <p className="muted setting-note">
        Patterns are random bars in 4/4. Down strums fall on the beat (and on the “&” with 16ths), up strums between them.
        Changing these settings stops the metronome.
      </p>
    </>
  )
}

interface ManualAnswer {
  string: number | null
  fret: number | null
  state: 'idle' | 'correct' | 'wrong'
}

const STRING_OPTIONS = STANDARD_GUITAR.tuning.map((m, i, all) => {
  const name = noteName(pcOf(m))
  const dup = all.filter((x) => pcOf(x) === pcOf(m)).length > 1
  return { value: i, label: dup ? `${name} (${i === 0 ? 'low' : 'high'})` : name }
})

interface Game {
  startedAt: number
  done: number
  right: number
  wrong: number
  mistakes: number
  /** Wrong tries per note (key) that hasn't been answered yet. */
  misses: Record<string, number>
}

/** Seconds per note in a game of "identify single note". */
const NOTE_TIME_LIMIT = 5

function formatTime(sec: number) {
  return `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`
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
  const [answers, setAnswers] = useState<ManualAnswer[]>([])
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [game, setGame] = useState<Game | null>(null)
  const [gamePanel, setGamePanel] = useState<'closed' | 'menu' | 'result'>('closed')
  const [lastResult, setLastResult] = useState<GameResult | null>(null)
  const [history, setHistory] = useState<GameResult[]>(loadGames)
  useEffect(() => {
    if (!settingsOpen) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setSettingsOpen(false)
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [settingsOpen])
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

  const [roundNo, setRoundNo] = useState(0)
  const [timedOut, setTimedOut] = useState(false)
  const start = useCallback((m: Mode, s: Settings, prev: Round | null) => {
    setRound(newRound(m, TUNING, s, prev))
    setRoundNo((n) => n + 1)
    setTimedOut(false)
    setFeedback(null)
    setOverlay(null)
    setAnswers([])
  }, [])

  const changeMode = (m: Mode) => {
    setGame(null)
    setMode(m)
    start(m, settings, null)
  }
  const changeSettings = (patch: Partial<Settings>) => {
    const s = { ...settings, ...patch }
    setSettings(s)
    // Switching the answer method keeps the current question.
    if ('input' in patch) {
      setFeedback(null)
      setOverlay(null)
      setAnswers([])
      return
    }
    // Switching fret order restarts from the first fret.
    start(mode, s, 'fretOrder' in patch ? null : round)
  }
  const next = () => start(mode, settings, round)
  const setStrumBpm = useCallback((strumBpm: number) => setSettings((s) => ({ ...s, strumBpm })), [])

  // k identifies the note being answered, so a game can tell first-try answers apart.
  const mark = (ok: boolean, k = '_') => {
    setScore((x) => (ok ? { ...x, correct: x.correct + 1 } : { ...x, wrong: x.wrong + 1 }))
    setFeedback(ok ? 'correct' : 'wrong')
    if (!game) return
    const misses = { ...game.misses }
    if (!ok) {
      misses[k] = (misses[k] ?? 0) + 1
      setGame({ ...game, misses, mistakes: game.mistakes + 1 })
      return
    }
    const firstTry = !misses[k]
    delete misses[k]
    finishNote({ ...game, misses, done: game.done + 1, right: game.right + (firstTry ? 1 : 0), wrong: game.wrong + (firstTry ? 0 : 1) })
  }

  // A game note is finished: count it, and end the game after 50 notes.
  const finishNote = (g: Game) => {
    if (g.done < GAME_LENGTH) {
      setGame(g)
      return
    }
    // Game over after 50 notes: save the result and show it.
    const result: GameResult = {
      date: new Date().toISOString(),
      mode,
      input: settings.input?.[mode] === 'dropdowns' ? 'dropdowns' : 'board',
      right: g.right,
      wrong: g.wrong,
      mistakes: g.mistakes,
      seconds: Math.round((Date.now() - g.startedAt) / 1000),
    }
    saveGame(result)
    setHistory(loadGames())
    setLastResult(result)
    setGame(null)
    setGamePanel('result')
  }

  const startGame = () => {
    setGame({ startedAt: Date.now(), done: 0, right: 0, wrong: 0, mistakes: 0, misses: {} })
    setElapsed(0)
    setScore({ correct: 0, wrong: 0 })
    setGamePanel('closed')
    start(mode, settings, null)
  }

  // Game clock.
  const [elapsed, setElapsed] = useState(0)
  const gameStart = game?.startedAt ?? null
  useEffect(() => {
    if (gameStart === null) return
    const t = setInterval(() => setElapsed(Math.round((Date.now() - gameStart) / 1000)), 1000)
    return () => clearInterval(t)
  }, [gameStart])

  const pool = notePool(settings)
  const theory = mode === 'scales' || mode === 'chords' || mode === 'intervals' || mode === 'strumming'
  const theoryScore = {
    score,
    onMark: (ok: boolean) => setScore((x) => (ok ? { ...x, correct: x.correct + 1 } : { ...x, wrong: x.wrong + 1 })),
    onResetScore: () => setScore({ correct: 0, wrong: 0 }),
  }
  const activeStrings = settings.strings ?? TUNING.map((_, i) => i)
  const perFret = mode === 'identify-fret' || mode === 'select-fret'
  const nn = (pc: PitchClass) => noteName(pc, settings.sharps)
  const input: InputMethod = settings.input?.[mode] === 'dropdowns' ? 'dropdowns' : 'board'
  const rows = round ? manualRows(round) : []
  const answerAt = (i: number): ManualAnswer => answers[i] ?? { string: null, fret: null, state: 'idle' }
  const done =
    input === 'dropdowns' && round?.kind === 'select'
      ? rows.length > 0 && rows.every((_, i) => answerAt(i).state === 'correct')
      : round
        ? isDone(round)
        : false

  // Dropdown mode: check a row as soon as both string and fret are chosen.
  const setManual = (i: number, patch: Partial<Pick<ManualAnswer, 'string' | 'fret'>>) => {
    const cur = { ...answerAt(i), ...patch, state: 'idle' as ManualAnswer['state'] }
    if (cur.string !== null && cur.fret !== null) {
      const row = rows[i]
      const usedElsewhere = rows.some(
        (_, j) => j !== i && answerAt(j).state === 'correct' && answerAt(j).string === cur.string && answerAt(j).fret === cur.fret,
      )
      const ok =
        pcAt(TUNING, cur.string, cur.fret) === row.pc &&
        (row.string === undefined || row.string === cur.string) &&
        (row.fret === undefined || row.fret === cur.fret) &&
        cur.fret >= settings.minFret &&
        cur.fret <= settings.maxFret &&
        !usedElsewhere
      cur.state = ok ? 'correct' : 'wrong'
      mark(ok, `row${i}`)
    }
    const next = rows.map((_, j) => answerAt(j))
    next[i] = cur
    setAnswers(next)
  }

  // Identify: answer for a target position.
  const guess = (target: Pos, pc: PitchClass) => {
    if (!round || round.kind !== 'identify') return
    const k = key(target)
    if (round.solved.includes(k)) return
    const ok = pcAt(TUNING, target.string, target.fret) === pc
    mark(ok, k)
    if (ok) {
      if (round.mode === 'identify-fret' && input === 'board') setOverlay({ target, correctPc: pc })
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

  // Game in "identify single note": 5 seconds per note, then it counts as wrong.
  const timed = !!game && mode === 'identify-single' && round?.kind === 'identify'
  const timerRunning = timed && !timedOut && round?.kind === 'identify' && round.solved.length === 0
  const timeUp = () => {
    if (!game || round?.kind !== 'identify') return
    const k = key(round.targets[0])
    setTimedOut(true)
    setScore((x) => ({ ...x, wrong: x.wrong + 1 }))
    setFeedback('wrong')
    setRound({ ...round, solved: [k] })
    const misses = { ...game.misses }
    delete misses[k]
    finishNote({ ...game, misses, done: game.done + 1, wrong: game.wrong + 1 })
  }
  const timeUpRef = useRef(timeUp)
  useEffect(() => {
    timeUpRef.current = timeUp
  })
  useEffect(() => {
    if (!timerRunning) return
    const t = setTimeout(() => timeUpRef.current(), NOTE_TIME_LIMIT * 1000)
    return () => clearTimeout(t)
  }, [timerRunning, roundNo])

  // Select: click on the board.
  const pick = (string: number, fret: number) => {
    if (!round || round.kind !== 'select' || done) return
    const p = { string, fret }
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
        // Identify single note handles Enter itself (see below).
        if (e.key === 'Enter' && mode === 'identify-single') return
        e.preventDefault()
        start(mode, settings, round)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [done, mode, settings, round, start])

  // Identify single note: letter keys answer (Shift adds the ♯ or ♭ the app shows), Enter moves on.
  const keyTarget = mode === 'identify-single' && round?.kind === 'identify' ? round.targets[0] : null
  const keysBlocked = settingsOpen || gamePanel !== 'closed'
  const guessRef = useRef(guess)
  useEffect(() => {
    guessRef.current = guess
  })
  useEffect(() => {
    if (!keyTarget || keysBlocked) return
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return
      const t = e.target
      if (t instanceof HTMLInputElement || t instanceof HTMLSelectElement || t instanceof HTMLTextAreaElement) return
      if (t instanceof HTMLElement && t.isContentEditable) return
      if (e.key === 'Enter') {
        // Also when a button has focus, so Enter doesn't click it as well.
        if (!done) return
        e.preventDefault()
        start(mode, settings, round)
        return
      }
      const letter = /^Key([A-G])$/.exec(e.code)?.[1] ?? (/^[a-g]$/i.test(e.key) ? e.key.toUpperCase() : null)
      if (!letter || done) return
      const natural = NATURALS['CDEFGAB'.indexOf(letter)]
      const pc = e.shiftKey ? (natural + (settings.sharps ? 1 : 11)) % 12 : natural
      if (!pool.includes(pc)) return
      e.preventDefault()
      guessRef.current(keyTarget, pc)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [keyTarget, keysBlocked, done, mode, settings, round, start, pool])

  // ----- what to draw -----
  const dots: Dot[] = []
  let prompt: React.ReactNode = 'No notes match your settings. Pick more notes or widen the fret range.'
  let highlightFret: number | undefined
  let highlightString: number | undefined
  let canPick: ((s: number, f: number) => boolean) | undefined

  if (round?.kind === 'identify') {
    for (const t of round.targets) {
      const solved = round.solved.includes(key(t))
      dots.push({
        ...t,
        state: solved ? (timedOut ? 'wrong' : 'correct') : 'question',
        label: solved ? nn(pcAt(TUNING, t.string, t.fret)) : '?',
        ...(timerRunning ? { timer: NOTE_TIME_LIMIT, timerKey: roundNo } : {}),
        onClick:
          round.mode === 'identify-fret' && !solved && !overlay?.correctPc
            ? () => setOverlay({ target: t, correctPc: null })
            : undefined,
      })
    }
    if (round.mode === 'identify-fret') {
      highlightFret = round.fret
      prompt = (
        <>
          Tap each <span className="q">?</span> on fret {round.fret} and name the note
        </>
      )
    } else {
      const t = round.targets[0]
      prompt = (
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
    const onString = (s: number) => activeStrings.includes(s)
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
      canPick = (s, f) => !done && f === round.fret && onString(s) && !taken(s, f)
      prompt = (
        <>
          Find <NoteChip pc={round.pc} sharps={settings.sharps} /> on fret {round.fret}
        </>
      )
    } else {
      canPick = (s, f) => !done && inRange(f) && onString(s) && !taken(s, f)
      prompt = (
        <>
          Find every <NoteChip pc={round.pc} sharps={settings.sharps} />
        </>
      )
    }
  }

  if (input === 'dropdowns' && round?.kind === 'identify' && round.mode === 'identify-fret') {
    prompt = <>Fret {round.fret}: name the note on each string</>
  }
  if (input === 'dropdowns' && round?.kind === 'identify' && round.mode === 'identify-single') {
    const t = round.targets[0]
    prompt = (
      <>
        Which note is on the <b>{stringName(TUNING, t.string)}</b>, <b>fret {t.fret}</b>?
        {timerRunning && (
          <span className="inline-timer">
            ?<TimerRing key={roundNo} seconds={NOTE_TIME_LIMIT} />
          </span>
        )}
      </>
    )
  }

  // Progress for quizzes with several notes to answer: shown on the Next button instead of the badge.
  const total = input === 'dropdowns' && round?.kind === 'select' ? rows.length : round?.kind === 'select' && !round.needAll ? 1 : (round?.targets.length ?? 0)
  const answered =
    input === 'dropdowns' && round?.kind === 'select'
      ? rows.filter((_, i) => answerAt(i).state === 'correct').length
      : round?.kind === 'identify'
        ? round.solved.length
        : (round?.found.length ?? 0)
  const multi = total > 1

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

  const single = round?.kind === 'identify' && round.mode === 'identify-single' ? round.targets[0] : null
  const singleWrong = single && round?.kind === 'identify' ? (round.wrong[key(single)] ?? []) : []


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
        {navOpen && (
          <div className="mode-group">
            <h2>Explore</h2>
            <div className="mode-items">
              <button className={`pill ${mode === 'free' ? 'on' : ''}`} onClick={() => changeMode('free')}>
                free practise
              </button>
            </div>
          </div>
        )}
        {navOpen &&
          [...MODES, ...THEORY].map((g) => (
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
          <div className={`feedback ${perFret || multi || mode === 'free' ? 'none' : (feedback ?? 'none')}`} aria-live="polite">
            {feedback === 'correct' ? 'Correct ✓' : timedOut ? 'Time’s up ✗' : feedback === 'wrong' ? 'Wrong ✗' : ''}
          </div>
          {mode !== 'free' && !theory && (
            <button
              className={`icon-button game-button ${game ? 'on' : ''}`}
              onClick={() => setGamePanel('menu')}
              aria-label="Game"
              title="Game: 50 notes"
            >
              <Icon name="game" />
            </button>
          )}
          <button className="icon-button settings-button" onClick={() => setSettingsOpen(true)} aria-label="Settings" title="Settings">
            <Icon name="cog" />
          </button>
        </div>

        {game && (
          <div className="game-bar" aria-live="polite">
            <b>Game</b>
            <span>
              note {Math.min(game.done + 1, GAME_LENGTH)} of {GAME_LENGTH}
            </span>
            <span className="good">✓ {game.right}</span>
            <span className="bad">✗ {game.wrong}</span>
            <span className="muted">{formatTime(elapsed)}</span>
            <button className="pill stop" onClick={() => setGame(null)}>
              Stop
            </button>
          </div>
        )}

        {mode === 'scales' ? (
          <ScalesQuiz types={settings.scaleTypes} roots={settings.scaleRoots} {...theoryScore} />
        ) : mode === 'chords' ? (
          <ChordsQuiz types={settings.chordTypes} roots={settings.chordRoots} {...theoryScore} />
        ) : mode === 'intervals' ? (
          <IntervalQuiz
            intervals={settings.intervals}
            directions={settings.intervalDirections}
            low={settings.intervalLow}
            high={settings.intervalHigh}
            speed={settings.intervalSpeed}
            autoplay={settings.intervalAutoplay}
            {...theoryScore}
          />
        ) : mode === 'strumming' ? (
          <StrummingPractice
            bpm={settings.strumBpm}
            subdivision={settings.strumSubdivision}
            density={settings.strumDensity}
            countInBars={settings.strumCountIn}
            repeat={settings.strumRepeat}
            click={settings.strumClick}
            startOnOne={settings.strumStartOnOne}
            onBpm={setStrumBpm}
          />
        ) : mode === 'free' ? (
          <FreePractice tuning={TUNING} fretCount={FRET_COUNT} sharps={settings.sharps} />
        ) : (
          <>
        <p className="prompt">{prompt}</p>

        {input === 'board' ? (
          <div className="board-scroll" ref={scrollRef}>
          <Fretboard
            tuning={TUNING}
            fretCount={FRET_COUNT}
            minFret={settings.minFret}
            maxFret={settings.maxFret}
            dots={dots}
            highlightFret={highlightFret}
            highlightString={highlightString}
            activeStrings={activeStrings}
            canPick={canPick}
            onPick={round?.kind === 'select' ? pick : undefined}
          >
            {overlayEl}
          </Fretboard>
        </div>
        ) : (
          <div className="manual">
            {round?.kind === 'identify' &&
              round.mode === 'identify-fret' &&
              round.targets.map((t) => {
                  const k = key(t)
                  const solved = round.solved.includes(k)
                  const wrong = round.wrong[k] ?? []
                  const answer = pcAt(TUNING, t.string, t.fret)
                  const value = solved ? answer : (wrong[wrong.length - 1] ?? null)
                  const state = solved ? 'correct' : value !== null ? 'wrong' : 'idle'
                  const c = noteColor(pcOf(TUNING[t.string]))
                  return (
                    <div key={k} className={`manual-row ${state}`}>
                      <span className="string-badge" style={{ background: c.fill, borderColor: c.border }}>
                        {stringName(TUNING, t.string)}
                      </span>
                      <span className="muted row-fret">fret {t.fret}</span>
                      <label>
                        <span>Note</span>
                        <select
                          value={value ?? ''}
                          disabled={solved}
                          onChange={(e) => e.target.value !== '' && guess(t, +e.target.value)}
                        >
                          <option value="">–</option>
                          {pool.map((pc) => (
                            <option key={pc} value={pc} disabled={!solved && wrong.includes(pc) && pc !== value}>
                              {nn(pc)}
                            </option>
                          ))}
                        </select>
                      </label>
                      <span className="manual-state" aria-live="polite">
                        {state === 'correct' ? '✓' : state === 'wrong' ? '✗' : ''}
                      </span>
                    </div>
                  )
                })}
            {rows.map((row, i) => {
              const a = answerAt(i)
              const locked = a.state === 'correct'
              return (
                <div key={`${round?.kind}-${i}`} className={`manual-row ${a.state}`}>
                  <NoteChip pc={row.pc} sharps={settings.sharps} />
                  <label>
                    <span>String</span>
                    <select
                      value={a.string ?? ''}
                      disabled={locked}
                      onChange={(e) => setManual(i, { string: e.target.value === '' ? null : +e.target.value })}
                    >
                      <option value="">–</option>
                      {STRING_OPTIONS.filter((o) => activeStrings.includes(o.value)).map((o) => (
                        <option key={o.value} value={o.value}>
                          {o.label}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    <span>Fret</span>
                    <select
                      value={a.fret ?? ''}
                      disabled={locked}
                      onChange={(e) => setManual(i, { fret: e.target.value === '' ? null : +e.target.value })}
                    >
                      <option value="">–</option>
                      {Array.from({ length: FRET_COUNT + 1 }, (_, f) => (
                        <option key={f} value={f}>
                          {f}
                        </option>
                      ))}
                    </select>
                  </label>
                  <span className="manual-state" aria-live="polite">
                    {a.state === 'correct' ? '✓' : a.state === 'wrong' ? '✗' : ''}
                  </span>
                </div>
              )
            })}
          </div>
        )}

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
          <div className="score-actions">
            {!game && !done && (
              <button className="pill skip" onClick={next} title="Skip this question">
                Skip
              </button>
            )}
            <button className="pill next" disabled={!done} onClick={next}>
              Next{multi ? ` ${answered}/${total}` : ''} →
            </button>
          </div>
        </div>

        {single && (
          <div className="answers">
            {pool.map((pc) => {
              const solved = round?.kind === 'identify' && round.solved.length > 0
              const isAnswer = pcAt(TUNING, single.string, single.fret) === pc
              return (
                <button
                  key={pc}
                  className={`answer ${solved && isAnswer ? 'correct' : singleWrong.includes(pc) ? 'wrong' : ''}`}
                  disabled={solved || singleWrong.includes(pc)}
                  onClick={() => guess(single, pc)}
                >
                  {nn(pc)}
                </button>
              )
            })}
          </div>
        )}
        {single && (
          <p className="key-hint muted">
            Keyboard: <kbd>A</kbd>–<kbd>G</kbd> to answer
            {pool.some((pc) => !NATURALS.includes(pc)) && (
              <>
                , <kbd>Shift</kbd> + letter for {settings.sharps ? '♯' : '♭'}
              </>
            )}
            , <kbd>Enter</kbd> for the next note
          </p>
        )}
          </>
        )}

        {gamePanel !== 'closed' && (
          <div className="settings-backdrop" onClick={() => setGamePanel('closed')}>
            <section className="settings game-panel" role="dialog" aria-label="Game" onClick={(e) => e.stopPropagation()}>
              <div className="settings-head">
                <h2>{gamePanel === 'result' ? 'Game over' : 'Game'}</h2>
                <button className="close" onClick={() => setGamePanel('closed')} aria-label="Close">
                  <Icon name="close" />
                </button>
              </div>
              {gamePanel === 'result' && lastResult ? (
                <div className="game-result">
                  <div>
                    <b className="good">{lastResult.right}</b>
                    <span>right</span>
                  </div>
                  <div>
                    <b className="bad">{lastResult.wrong}</b>
                    <span>wrong</span>
                  </div>
                  <div>
                    <b>{formatTime(lastResult.seconds)}</b>
                    <span>time</span>
                  </div>
                </div>
              ) : (
                <p className="muted game-intro">
                  {GAME_LENGTH} notes in <b>{TITLES[mode]}</b> with your current settings. A note counts as right if you get it on the
                  first try.
                </p>
              )}
              <div className="row-buttons">
                <button className="pill next" onClick={startGame}>
                  {game ? 'Restart game' : gamePanel === 'result' ? 'Play again' : 'Start game'}
                </button>
              </div>
              <h3 className="history-title">Past games</h3>
              {history.length === 0 ? (
                <p className="muted">No games yet.</p>
              ) : (
                <>
                  <table className="history">
                    <thead>
                      <tr>
                        <th>Date</th>
                        <th>Quiz</th>
                        <th>Right</th>
                        <th>Wrong</th>
                        <th>Time</th>
                      </tr>
                    </thead>
                    <tbody>
                      {[...history]
                        .reverse()
                        .slice(0, 30)
                        .map((g) => (
                          <tr key={g.date} className={g.mode === mode ? '' : 'other'}>
                            <td>
                              {new Date(g.date).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}{' '}
                              {new Date(g.date).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })}
                            </td>
                            <td>{TITLES[g.mode]}</td>
                            <td className="good">{g.right}</td>
                            <td className="bad">{g.wrong}</td>
                            <td>{formatTime(g.seconds)}</td>
                          </tr>
                        ))}
                    </tbody>
                  </table>
                  <button
                    className="link-button"
                    onClick={() => {
                      if (window.confirm('Delete all past game results?')) {
                        clearGames()
                        setHistory([])
                      }
                    }}
                  >
                    Clear history
                  </button>
                </>
              )}
            </section>
          </div>
        )}

        {settingsOpen && (
          <div className="settings-backdrop" onClick={() => setSettingsOpen(false)}>
            <section className="settings" role="dialog" aria-label="Settings" onClick={(e) => e.stopPropagation()}>
              <div className="settings-head">
                <h2>Settings</h2>
                <button className="close" onClick={() => setSettingsOpen(false)} aria-label="Close settings">
                  <Icon name="close" />
                </button>
              </div>
          {mode === 'scales' && (
            <TheorySettings
              label="Scales"
              types={SCALE_TYPES}
              chosen={settings.scaleTypes}
              roots={settings.scaleRoots}
              onTypes={(scaleTypes) => changeSettings({ scaleTypes })}
              onRoots={(scaleRoots) => changeSettings({ scaleRoots })}
              note="Scales are spelled so every letter appears once, e.g. G major has F♯, not G♭."
            />
          )}
          {mode === 'chords' && (
            <TheorySettings
              label="Chords"
              types={CHORD_TYPES}
              chosen={settings.chordTypes}
              roots={settings.chordRoots}
              onTypes={(chordTypes) => changeSettings({ chordTypes })}
              onRoots={(chordRoots) => changeSettings({ chordRoots })}
              note="Chords are spelled from the major scale on their root, e.g. D major is D F♯ A."
            />
          )}
          {mode === 'intervals' && (
            <IntervalSettings settings={settings} onChange={changeSettings} />
          )}
          {mode === 'strumming' && <StrummingSettings settings={settings} onChange={changeSettings} />}
          {mode !== 'free' && !theory && (
            <>
          <div className="setting">
            <span className="setting-label">Answer with</span>
            <div className="segmented" role="radiogroup" aria-label="Answer with">
              {(
                [
                  ['board', 'Fretboard'],
                  ['dropdowns', 'Dropdowns'],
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
            <span className="setting-label">Strings</span>
            <div className="chips">
              {TUNING.map((_, i) => i)
                .reverse()
                .map((i) => {
                  const on = activeStrings.includes(i)
                  return (
                    <button
                      key={i}
                      className={`note-toggle string-toggle ${on ? 'on' : ''}`}
                      aria-pressed={on}
                      aria-label={`${stringName(TUNING, i)} ${on ? 'on' : 'off'}`}
                      onClick={() => {
                        const strings = on ? activeStrings.filter((x) => x !== i) : [...activeStrings, i].sort((a, b) => a - b)
                        if (strings.length) changeSettings({ strings })
                      }}
                    >
                      {STRING_OPTIONS[i].label.replace(' (low)', '').replace(' (high)', '')}
                      <small>{i === 0 ? 'low' : i === TUNING.length - 1 ? 'high' : ''}</small>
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
            </>
          )}
          {mode === 'identify-fret' && (
            <div className="setting">
              <span className="setting-label">Fret order</span>
              <div className="segmented" role="radiogroup" aria-label="Fret order">
                {(
                  [
                    ['random', 'Random'],
                    ['ascending', 'In order'],
                  ] as const
                ).map(([value, label]) => (
                  <button
                    key={value}
                    role="radio"
                    aria-checked={settings.fretOrder === value}
                    className={settings.fretOrder === value ? 'on' : ''}
                    onClick={() => changeSettings({ fretOrder: value })}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
          )}
          {!theory && (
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
          )}
            </section>
          </div>
        )}
      </main>
    </div>
  )
}
