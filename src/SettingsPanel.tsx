import { useState } from 'react'
import { ALL_PCS, TUNING_PRESETS, midiToName, nameToMidi, noteName } from './music'
import type { NotePool, QuizMode, Settings } from './settings'

interface Props {
  settings: Settings
  update: (patch: Partial<Settings>) => void
  reset: () => void
  clearStats: () => void
}

function Toggle(props: { label: string; checked: boolean; onChange: (v: boolean) => void; hint?: string }) {
  return (
    <label className="toggle" title={props.hint}>
      <input type="checkbox" checked={props.checked} onChange={(e) => props.onChange(e.target.checked)} />
      <span>{props.label}</span>
    </label>
  )
}

function Segmented<T extends string>(props: {
  value: T
  options: { value: T; label: string }[]
  onChange: (v: T) => void
}) {
  return (
    <div className="segmented" role="radiogroup">
      {props.options.map((o) => (
        <button
          key={o.value}
          role="radio"
          aria-checked={props.value === o.value}
          className={props.value === o.value ? 'on' : ''}
          onClick={() => props.onChange(o.value)}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}

function TuningEditor({ settings, update }: Pick<Props, 'settings' | 'update'>) {
  const [drafts, setDrafts] = useState<Record<number, string>>({})
  const { tuning } = settings

  const setTuning = (next: number[], presetId = 'custom') => {
    const strings = settings.strings.filter((s) => s < next.length)
    update({
      tuning: next,
      presetId,
      strings: strings.length ? strings : next.map((_, i) => i),
    })
    setDrafts({})
  }

  return (
    <>
      <select
        value={settings.presetId}
        onChange={(e) => {
          const p = TUNING_PRESETS.find((t) => t.id === e.target.value)
          if (p) setTuning(p.tuning, p.id)
        }}
      >
        {TUNING_PRESETS.map((p) => (
          <option key={p.id} value={p.id}>
            {p.name}
          </option>
        ))}
        <option value="custom">Custom</option>
      </select>
      <div className="tuning-row">
        {tuning.map((midi, i) => (
          <div key={i} className="tuning-cell">
            <button
              aria-label="Tune up a semitone"
              onClick={() => setTuning(tuning.map((m, j) => (j === i ? m + 1 : m)))}
            >
              ▲
            </button>
            <input
              value={drafts[i] ?? midiToName(midi, settings.accidentals)}
              onChange={(e) => setDrafts({ ...drafts, [i]: e.target.value })}
              onBlur={(e) => {
                const m = nameToMidi(e.target.value)
                if (m !== null && m > 10 && m < 100) setTuning(tuning.map((x, j) => (j === i ? m : x)))
                else setDrafts({})
              }}
              aria-label={`String ${tuning.length - i} tuning`}
            />
            <button
              aria-label="Tune down a semitone"
              onClick={() => setTuning(tuning.map((m, j) => (j === i ? m - 1 : m)))}
            >
              ▼
            </button>
          </div>
        ))}
      </div>
      <div className="row">
        <button
          disabled={tuning.length <= 1}
          onClick={() => setTuning(tuning.slice(1))}
          title="Remove the lowest string"
        >
          − low string
        </button>
        <button
          disabled={tuning.length >= 12}
          onClick={() => setTuning([tuning[0] - 5, ...tuning])}
          title="Add a string a fourth below the lowest"
        >
          + low string
        </button>
        <button
          disabled={tuning.length >= 12}
          onClick={() => setTuning([...tuning, tuning[tuning.length - 1] + 5])}
          title="Add a string a fourth above the highest"
        >
          + high string
        </button>
      </div>
      <p className="hint">Type a note like E2, F#3 or Bb1, or use the arrows. Lowest string is on the left.</p>
    </>
  )
}

export default function SettingsPanel({ settings: s, update, reset, clearStats }: Props) {
  const fretOptions = Array.from({ length: 25 }, (_, i) => i)
  return (
    <div className="settings">
      <section>
        <h3>Practice mode</h3>
        <Segmented<QuizMode>
          value={s.mode}
          onChange={(mode) => update({ mode })}
          options={[
            { value: 'name', label: 'Name the note' },
            { value: 'find', label: 'Find on string' },
            { value: 'findAll', label: 'Find all' },
          ]}
        />
      </section>

      <section>
        <h3>Instrument &amp; tuning</h3>
        <TuningEditor settings={s} update={update} />
      </section>

      <section>
        <h3>Frets</h3>
        <div className="row">
          <label>
            From
            <select value={s.minFret} onChange={(e) => update({ minFret: Math.min(+e.target.value, s.maxFret) })}>
              {fretOptions.filter((f) => f <= s.fretCount).map((f) => (
                <option key={f}>{f}</option>
              ))}
            </select>
          </label>
          <label>
            to
            <select value={s.maxFret} onChange={(e) => update({ maxFret: Math.max(+e.target.value, s.minFret) })}>
              {fretOptions.filter((f) => f <= s.fretCount).map((f) => (
                <option key={f}>{f}</option>
              ))}
            </select>
          </label>
          <label>
            Frets shown
            <select
              value={s.fretCount}
              onChange={(e) => {
                const fretCount = +e.target.value
                update({
                  fretCount,
                  maxFret: Math.min(s.maxFret, fretCount),
                  minFret: Math.min(s.minFret, fretCount),
                })
              }}
            >
              {[5, 7, 9, 12, 15, 17, 19, 21, 22, 24].map((f) => (
                <option key={f}>{f}</option>
              ))}
            </select>
          </label>
        </div>
        <div className="row chips">
          {[
            ['Open–5', 0, 5],
            ['0–12', 0, 12],
            ['5–9', 5, 9],
            ['7–12', 7, 12],
            ['12–' + s.fretCount, 12, s.fretCount],
            ['All', 0, s.fretCount],
          ].map(([label, a, b]) => (
            <button
              key={label as string}
              className={s.minFret === a && s.maxFret === Math.min(b as number, s.fretCount) ? 'on' : ''}
              onClick={() => update({ minFret: Math.min(a as number, s.fretCount), maxFret: Math.min(b as number, s.fretCount) })}
            >
              {label}
            </button>
          ))}
        </div>
      </section>

      <section>
        <h3>Strings</h3>
        <div className="row chips">
          {s.tuning
            .map((midi, i) => ({ midi, i }))
            .reverse()
            .map(({ midi, i }) => {
              const on = s.strings.includes(i)
              return (
                <button
                  key={i}
                  className={on ? 'on' : ''}
                  onClick={() => {
                    const strings = on ? s.strings.filter((x) => x !== i) : [...s.strings, i].sort()
                    if (strings.length) update({ strings })
                  }}
                >
                  {s.tuning.length - i}: {noteName(midi % 12, s.accidentals === 'both' ? 'sharps' : s.accidentals)}
                </button>
              )
            })}
        </div>
        <div className="row">
          <button onClick={() => update({ strings: s.tuning.map((_, i) => i) })}>All</button>
          <button onClick={() => update({ strings: [0, 1].filter((i) => i < s.tuning.length) })}>Two lowest</button>
        </div>
      </section>

      <section>
        <h3>Notes</h3>
        <Segmented<NotePool>
          value={s.notePool}
          onChange={(notePool) => update({ notePool })}
          options={[
            { value: 'naturals', label: 'Naturals' },
            { value: 'all', label: 'All 12' },
            { value: 'custom', label: 'Pick…' },
          ]}
        />
        {s.notePool === 'custom' && (
          <div className="row chips">
            {ALL_PCS.map((pc) => {
              const on = s.customNotes.includes(pc)
              return (
                <button
                  key={pc}
                  className={on ? 'on' : ''}
                  onClick={() => {
                    const customNotes = on ? s.customNotes.filter((x) => x !== pc) : [...s.customNotes, pc]
                    if (customNotes.length) update({ customNotes })
                  }}
                >
                  {noteName(pc, s.accidentals)}
                </button>
              )
            })}
          </div>
        )}
        <h4>Accidentals</h4>
        <Segmented
          value={s.accidentals}
          onChange={(accidentals) => update({ accidentals })}
          options={[
            { value: 'sharps', label: '♯ Sharps' },
            { value: 'flats', label: '♭ Flats' },
            { value: 'both', label: 'Both' },
          ]}
        />
      </section>

      <section>
        <h3>Display</h3>
        <Toggle label="Left-handed" checked={s.leftHanded} onChange={(leftHanded) => update({ leftHanded })} />
        <Toggle
          label="Low string on top"
          hint="Off: like tab (high e on top). On: as you look down at the guitar."
          checked={s.lowStringOnTop}
          onChange={(lowStringOnTop) => update({ lowStringOnTop })}
        />
        <Toggle label="Fret numbers" checked={s.showFretNumbers} onChange={(showFretNumbers) => update({ showFretNumbers })} />
        <Toggle label="Inlay dots" checked={s.showInlays} onChange={(showInlays) => update({ showInlays })} />
        <Toggle
          label="After answering, show the same note everywhere"
          checked={s.revealAllAfterAnswer}
          onChange={(revealAllAfterAnswer) => update({ revealAllAfterAnswer })}
        />
      </section>

      <section>
        <h3>Practice</h3>
        <Toggle label="Sound" checked={s.sound} onChange={(sound) => update({ sound })} />
        <Toggle
          label="Adaptive (drill weak spots more)"
          checked={s.adaptive}
          onChange={(adaptive) => update({ adaptive })}
        />
        <Toggle label="Auto-advance" checked={s.autoAdvance} onChange={(autoAdvance) => update({ autoAdvance })} />
        {s.autoAdvance && (
          <label className="slider">
            Delay {(s.autoAdvanceMs / 1000).toFixed(1)}s
            <input
              type="range"
              min={200}
              max={3000}
              step={100}
              value={s.autoAdvanceMs}
              onChange={(e) => update({ autoAdvanceMs: +e.target.value })}
            />
          </label>
        )}
        <label className="slider">
          Time limit {s.timerSeconds ? `${s.timerSeconds}s` : 'off'}
          <input
            type="range"
            min={0}
            max={15}
            step={1}
            value={s.timerSeconds}
            onChange={(e) => update({ timerSeconds: +e.target.value })}
          />
        </label>
      </section>

      <section className="row">
        <button onClick={reset}>Reset settings</button>
        <button
          onClick={() => {
            if (confirm('Clear your accuracy history for this tuning?')) clearStats()
          }}
        >
          Clear history
        </button>
      </section>
    </div>
  )
}
