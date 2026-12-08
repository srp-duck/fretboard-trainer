let ctx: AudioContext | null = null

function audio() {
  ctx ??= new AudioContext()
  if (ctx.state === 'suspended') void ctx.resume()
  return ctx
}

const freq = (midi: number) => 440 * Math.pow(2, (midi - 69) / 12)

/** A short plucked-string-ish tone. */
export function pluck(midi: number) {
  const ac = audio()
  const t = ac.currentTime
  const out = ac.createGain()
  out.gain.setValueAtTime(0.0001, t)
  out.gain.exponentialRampToValueAtTime(0.35, t + 0.01)
  out.gain.exponentialRampToValueAtTime(0.0001, t + 1.6)
  const filter = ac.createBiquadFilter()
  filter.type = 'lowpass'
  filter.frequency.setValueAtTime(freq(midi) * 6, t)
  filter.frequency.exponentialRampToValueAtTime(freq(midi) * 1.5, t + 1.2)
  for (const [type, mult, gain] of [
    ['triangle', 1, 1],
    ['sawtooth', 1, 0.25],
    ['sine', 2, 0.2],
  ] as const) {
    const o = ac.createOscillator()
    const g = ac.createGain()
    o.type = type
    o.frequency.value = freq(midi) * mult
    g.gain.value = gain
    o.connect(g).connect(filter)
    o.start(t)
    o.stop(t + 1.7)
  }
  filter.connect(out).connect(ac.destination)
}

export function buzz() {
  const ac = audio()
  const t = ac.currentTime
  const o = ac.createOscillator()
  const g = ac.createGain()
  o.type = 'square'
  o.frequency.value = 110
  g.gain.setValueAtTime(0.08, t)
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.25)
  o.connect(g).connect(ac.destination)
  o.start(t)
  o.stop(t + 0.3)
}
