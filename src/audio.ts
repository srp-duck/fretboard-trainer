/**
 * A small plucked-string synth for the ear-training quizzes. Each note is rendered once
 * into an AudioBuffer by additive synthesis: harmonics shaped like a string plucked near
 * the bridge, with the higher ones dying away faster. Pitch is exact, which matters when
 * the ear is judging intervals.
 */

let ctx: AudioContext | null = null
let master: GainNode | null = null
const cache = new Map<number, AudioBuffer>()
const playing = new Set<AudioBufferSourceNode>()

function context(): AudioContext | null {
  if (ctx) return ctx
  const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
  if (!AC) return null
  ctx = new AC()
  master = ctx.createGain()
  master.gain.value = 0.8
  master.connect(ctx.destination)
  return ctx
}

/**
 * Browsers only start audio after a tap or key press. Call this from an event handler
 * (it is also hooked to the first pointer or key event on the page).
 */
export function unlockAudio() {
  const c = context()
  if (c && c.state !== 'running') void c.resume()
}
if (typeof window !== 'undefined') {
  const once = () => {
    unlockAudio()
    window.removeEventListener('pointerdown', once)
    window.removeEventListener('keydown', once)
  }
  window.addEventListener('pointerdown', once)
  window.addEventListener('keydown', once)
}

export const audioReady = () => ctx?.state === 'running'

const freq = (midi: number) => 440 * 2 ** ((midi - 69) / 12)

const DURATION = 2.6

function render(c: AudioContext, midi: number): AudioBuffer {
  const hit = cache.get(midi)
  if (hit) return hit
  const sr = c.sampleRate
  const len = Math.floor(DURATION * sr)
  const buf = c.createBuffer(1, len, sr)
  const out = buf.getChannelData(0)
  const f0 = freq(midi)
  const pluck = 0.18 // pluck position along the string
  const partials: { w: number; amp: number; decay: number }[] = []
  for (let k = 1; k <= 24 && f0 * k < sr / 2.2; k++) {
    // Very slight stretch of the upper partials, like a real steel string.
    const fk = f0 * k * Math.sqrt(1 + 0.00008 * k * k)
    const amp = Math.abs(Math.sin(Math.PI * k * pluck)) / (k * 0.9)
    // Low notes ring longer; each harmonic fades faster than the one below it.
    const decay = (1.1 + f0 / 260) * (1 + 0.32 * (k - 1))
    partials.push({ w: (2 * Math.PI * fk) / sr, amp, decay: decay / sr })
  }
  const attack = Math.floor(0.004 * sr)
  let peak = 0
  for (let i = 0; i < len; i++) {
    let s = 0
    for (const p of partials) s += p.amp * Math.exp(-p.decay * i) * Math.sin(p.w * i)
    if (i < attack) s *= i / attack
    out[i] = s
    peak = Math.max(peak, Math.abs(s))
  }
  // Normalise, and fade the tail out so it never clicks.
  const fade = Math.floor(0.25 * sr)
  for (let i = 0; i < len; i++) {
    out[i] /= peak || 1
    if (i > len - fade) out[i] *= (len - i) / fade
  }
  cache.set(midi, buf)
  return buf
}

/** Stop anything still sounding. */
export function stopAll() {
  for (const s of playing) {
    try {
      s.stop()
    } catch {
      /* already stopped */
    }
  }
  playing.clear()
}

/**
 * Play notes: each entry is a MIDI note and its start time in seconds from now.
 * Notes starting together are made a little quieter so a chord isn't louder.
 */
export function playNotes(notes: { midi: number; at: number }[]) {
  const c = context()
  if (!c || !master) return
  unlockAudio()
  stopAll()
  const now = c.currentTime + 0.03
  for (const n of notes) {
    const together = notes.filter((m) => m.at === n.at).length
    const src = c.createBufferSource()
    src.buffer = render(c, n.midi)
    const g = c.createGain()
    g.gain.value = 0.7 / Math.sqrt(together)
    src.connect(g).connect(master)
    src.start(now + n.at)
    playing.add(src)
    src.onended = () => playing.delete(src)
  }
}

/** The shared audio context (created on first use), for code that schedules its own sounds. */
export function audioContext(): AudioContext | null {
  return context()
}

/**
 * A metronome click at an exact time on the audio clock. Accented clicks are higher.
 * level: 2 = bar start, 1 = beat, 0 = soft (count-in uses 2 for its first beat too).
 */
export function scheduleClick(time: number, level: 0 | 1 | 2) {
  const c = context()
  if (!c || !master) return
  const osc = c.createOscillator()
  const g = c.createGain()
  // A soft, woodblock-like sine tick: low enough not to hurt, the accent a fifth higher.
  osc.type = 'sine'
  osc.frequency.value = level === 2 ? 900 : level === 1 ? 600 : 500
  const peak = level === 2 ? 0.45 : level === 1 ? 0.32 : 0.14
  g.gain.setValueAtTime(0, time)
  g.gain.linearRampToValueAtTime(peak, time + 0.001)
  g.gain.exponentialRampToValueAtTime(0.0001, time + 0.05)
  osc.connect(g).connect(master)
  osc.start(time)
  osc.stop(time + 0.06)
}
