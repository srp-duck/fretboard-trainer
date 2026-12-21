import { useCallback, useEffect, useRef, useState } from 'react'
import { audioContext, scheduleClick, unlockAudio } from './audio'
import { BEATS_PER_BAR, BPM_MAX, BPM_MIN, COUNT_NAMES, makePattern, patternText, type Stroke, type StrumDensity } from './strumming'

interface Props {
  bpm: number
  subdivision: 8 | 16
  density: StrumDensity
  countInBars: number
  repeat: number
  click: boolean
  startOnOne: boolean
  onBpm: (bpm: number) => void
}

type Display =
  | { phase: 'idle' }
  | { phase: 'countin'; beat: number; barsLeft: number }
  | { phase: 'play'; pattern: number; bar: number; slot: number }

function Arrow({ dir }: { dir: 'D' | 'U' }) {
  return (
    <svg viewBox="0 0 24 40" aria-hidden="true">
      {dir === 'D' ? (
        <path d="M12 3v28M4 23l8 10 8-10" fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
      ) : (
        <path d="M12 37V9M4 17l8-10 8 10" fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
      )}
    </svg>
  )
}

function PatternView({
  pattern,
  sub,
  active,
  small,
  playheadRef,
}: {
  pattern: Stroke[]
  sub: 8 | 16
  active: number | null
  small?: boolean
  playheadRef?: React.RefObject<HTMLDivElement | null>
}) {
  const perBeat = sub / BEATS_PER_BAR
  return (
    <div className={`strum-pattern ${small ? 'small' : ''} sub-${sub}`} aria-label={patternText(pattern)}>
      {playheadRef && <div className="strum-playhead" ref={playheadRef} />}
      {Array.from({ length: BEATS_PER_BAR }, (_, b) => (
        <div key={b} className="strum-beat">
          {pattern.slice(b * perBeat, (b + 1) * perBeat).map((s, j) => {
            const i = b * perBeat + j
            return (
              <div key={i} className={`strum-slot ${s ? s.toLowerCase() : 'rest'} ${active === i ? 'active' : ''} ${j === 0 ? 'on-beat' : ''}`}>
                <div className="strum-stroke">{s ? <Arrow dir={s} /> : <span className="strum-rest" />}</div>
                <div className="strum-count">{j === 0 ? b + 1 : COUNT_NAMES[sub][j]}</div>
              </div>
            )
          })}
        </div>
      ))}
    </div>
  )
}

/** Shows random strumming patterns in 4/4 against a metronome, with the next one already in view. */
export default function StrummingPractice({ bpm, subdivision: sub, density, countInBars, repeat, click, startOnOne, onBpm }: Props) {
  const grow = (list: Stroke[][], n: number) => {
    const out = [...list]
    while (out.length < n) out.push(makePattern(sub, density, startOnOne, out[out.length - 1] ?? null))
    return out
  }
  const [patterns, setPatterns] = useState<Stroke[][]>(() => grow([], 2))

  const [display, setDisplay] = useState<Display>({ phase: 'idle' })
  const running = display.phase !== 'idle'

  // Timeline: beats are counted from the first count-in beat. Tempo changes move the anchor.
  const clock = useRef<{ ctx: AudioContext | null; anchorTime: number; anchorBeats: number; bpm: number; nextBeat: number } | null>(null)
  const timers = useRef<{ interval: number; frame: number } | null>(null)
  const playheadRef = useRef<HTMLDivElement | null>(null)
  const clickRef = useRef(click)
  useEffect(() => {
    clickRef.current = click
  }, [click])

  const now = () => {
    const c = clock.current?.ctx
    return c ? c.currentTime : performance.now() / 1000
  }

  const stop = useCallback(() => {
    if (timers.current) {
      clearInterval(timers.current.interval)
      cancelAnimationFrame(timers.current.frame)
    }
    timers.current = null
    clock.current = null
    setDisplay({ phase: 'idle' })
  }, [])

  // New patterns whenever the pattern settings change.
  const settingsKey = `${sub}|${density}|${startOnOne}|${repeat}|${countInBars}`
  const [lastKey, setLastKey] = useState(settingsKey)
  if (settingsKey !== lastKey) {
    setLastKey(settingsKey)
    setPatterns(grow([], 2))
    setDisplay({ phase: 'idle' })
  }
  useEffect(() => {
    if (!running && timers.current) stop()
  }, [running, stop])
  useEffect(() => stop, [stop])

  const countInBeats = countInBars * BEATS_PER_BAR
  const perBeat = sub / BEATS_PER_BAR

  const start = () => {
    unlockAudio()
    const ctx = audioContext()
    setPatterns(grow([], 2))
    const t0 = (ctx ? ctx.currentTime : performance.now() / 1000) + 0.15
    clock.current = { ctx, anchorTime: t0, anchorBeats: 0, bpm, nextBeat: 0 }
    const beatsAt = (t: number) => {
      const c = clock.current!
      return c.anchorBeats + ((t - c.anchorTime) * c.bpm) / 60
    }
    const timeOf = (beat: number) => {
      const c = clock.current!
      return c.anchorTime + ((beat - c.anchorBeats) * 60) / c.bpm
    }
    const schedule = () => {
      const c = clock.current
      if (!c) return
      const horizon = now() + 0.12
      while (timeOf(c.nextBeat) < horizon) {
        const b = c.nextBeat
        if (clickRef.current && c.ctx) scheduleClick(timeOf(b), b % BEATS_PER_BAR === 0 ? 2 : 1)
        c.nextBeat++
      }
    }
    let last = ''
    const frame = () => {
      if (!clock.current) return
      const beats = beatsAt(now())
      let d: Display
      if (beats < 0) d = { phase: 'countin', beat: 0, barsLeft: countInBars }
      else if (beats < countInBeats) {
        d = { phase: 'countin', beat: Math.floor(beats) % BEATS_PER_BAR, barsLeft: countInBars - Math.floor(beats / BEATS_PER_BAR) }
      } else {
        const pb = beats - countInBeats
        const bars = Math.floor(pb / BEATS_PER_BAR)
        const slot = Math.floor(pb * perBeat) % sub
        d = { phase: 'play', pattern: Math.floor(bars / repeat), bar: bars % repeat, slot }
      }
      // Smooth playhead across the bar (during count-in it waits at the start).
      const el = playheadRef.current
      if (el) {
        const frac = beats < countInBeats ? 0 : ((beats - countInBeats) % BEATS_PER_BAR) / BEATS_PER_BAR
        el.style.left = `${frac * 100}%`
        el.style.opacity = beats < countInBeats ? '0' : '1'
      }
      const k = JSON.stringify(d)
      if (k !== last) {
        last = k
        setDisplay(d)
      }
      if (timers.current) timers.current.frame = requestAnimationFrame(frame)
    }
    schedule()
    timers.current = { interval: window.setInterval(schedule, 25), frame: requestAnimationFrame(frame) }
    setDisplay({ phase: 'countin', beat: 0, barsLeft: countInBars })
  }

  // Tempo changes while playing keep the current position.
  useEffect(() => {
    const c = clock.current
    if (!c || c.bpm === bpm) return
    const t = now()
    c.anchorBeats = c.anchorBeats + ((t - c.anchorTime) * c.bpm) / 60
    c.anchorTime = t
    c.bpm = bpm
  }, [bpm])

  const setBpm = (v: number) => onBpm(Math.max(BPM_MIN, Math.min(BPM_MAX, Math.round(v))))
  const bpmRef = useRef(bpm)
  useEffect(() => {
    bpmRef.current = bpm
  }, [bpm])

  // Space starts and stops; + / - (or arrow up / down) change the tempo.
  const toggleRef = useRef<() => void>(() => {})
  useEffect(() => {
    toggleRef.current = () => (running ? stop() : start())
  })
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return
      const t = e.target
      if (t instanceof HTMLInputElement || t instanceof HTMLSelectElement || t instanceof HTMLTextAreaElement) return
      if (document.querySelector('.settings-backdrop')) return
      if (e.key === ' ' && !e.repeat) {
        if (t instanceof HTMLButtonElement) return
        e.preventDefault()
        toggleRef.current()
      } else if (e.key === '+' || e.key === '=' || e.key === 'ArrowUp') {
        e.preventDefault()
        onBpm(Math.min(BPM_MAX, bpmRef.current + (e.shiftKey ? 5 : 1)))
      } else if (e.key === '-' || e.key === 'ArrowDown') {
        e.preventDefault()
        onBpm(Math.max(BPM_MIN, bpmRef.current - (e.shiftKey ? 5 : 1)))
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onBpm])

  const current = display.phase === 'play' ? display.pattern : 0
  // Keep one pattern ahead of the one being played (old ones are dropped from view only).
  const shown = patterns.length < current + 2 ? grow(patterns, current + 2) : patterns
  if (shown !== patterns) setPatterns(shown)
  const pattern = shown[current]
  const next = shown[current + 1]
  const active = display.phase === 'play' ? display.slot : null

  return (
    <div className="strumming">
      <div className="strum-controls">
        <div className="bpm">
          <button className="pill bpm-step" onClick={() => setBpm(bpm - 5)} aria-label="5 BPM slower">
            −5
          </button>
          <button className="pill bpm-step" onClick={() => setBpm(bpm - 1)} aria-label="1 BPM slower">
            −1
          </button>
          <label className="bpm-value">
            <input
              type="number"
              min={BPM_MIN}
              max={BPM_MAX}
              value={bpm}
              onChange={(e) => e.target.value !== '' && setBpm(+e.target.value)}
              aria-label="Tempo in BPM"
            />
            <span>BPM</span>
          </label>
          <button className="pill bpm-step" onClick={() => setBpm(bpm + 1)} aria-label="1 BPM faster">
            +1
          </button>
          <button className="pill bpm-step" onClick={() => setBpm(bpm + 5)} aria-label="5 BPM faster">
            +5
          </button>
        </div>
        <input
          className="bpm-slider"
          type="range"
          min={BPM_MIN}
          max={BPM_MAX}
          value={bpm}
          onChange={(e) => setBpm(+e.target.value)}
          aria-label="Tempo slider"
        />
        <button className={`pill strum-start ${running ? 'stop' : ''}`} onClick={() => (running ? stop() : start())}>
          {running ? '■ Stop' : '▶ Start'}
        </button>
      </div>

      <div className="strum-stage">
        <div className="strum-head">
          <span className="strum-label">Now</span>
          {display.phase === 'countin' ? (
            <span className="strum-countin" aria-live="polite">
              Count-in
              {Array.from({ length: BEATS_PER_BAR }, (_, i) => (
                <b key={i} className={i === display.beat ? 'on' : i < display.beat ? 'past' : ''}>
                  {i + 1}
                </b>
              ))}
              {display.barsLeft > 1 && <span className="muted">({display.barsLeft} bars)</span>}
            </span>
          ) : display.phase === 'play' ? (
            <span className="muted">
              Pattern {display.pattern + 1}
              {repeat > 1 && ` · bar ${display.bar + 1} of ${repeat}`}
            </span>
          ) : (
            <span className="muted">Press Start (or Space): {countInBars ? `${countInBars} bar${countInBars > 1 ? 's' : ''} count-in, then play` : 'play'} what you see.</span>
          )}
        </div>
        <PatternView pattern={pattern} sub={sub} active={active} playheadRef={playheadRef} />
        <p className="strum-text muted">{patternText(pattern)}</p>
      </div>

      <div className="strum-stage next">
        <div className="strum-head">
          <span className="strum-label">Next</span>
        </div>
        <PatternView pattern={next} sub={sub} active={null} small />
      </div>

      <p className="muted setting-note">
        ↓ down strum, ↑ up strum, empty slot: keep the hand moving but miss the strings. <kbd>Space</kbd> start / stop,{' '}
        <kbd>+</kbd> <kbd>−</kbd> tempo.
      </p>
    </div>
  )
}
