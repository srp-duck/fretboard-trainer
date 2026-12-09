import { useState } from 'react'
import Fretboard, { type Dot } from './Fretboard'
import { noteColor, noteName, pcAt, stringName } from './music'

interface Props {
  tuning: number[]
  fretCount: number
  sharps: boolean
}

interface Spot {
  string: number
  fret: number
}

/** Tap any fret on any string to see which note it is. Tap a shown note again to hide it. */
export default function FreePractice({ tuning, fretCount, sharps }: Props) {
  const [shown, setShown] = useState<Spot[]>([])
  const [last, setLast] = useState<Spot | null>(null)

  const same = (a: Spot, b: Spot) => a.string === b.string && a.fret === b.fret
  const toggle = (spot: Spot) => {
    if (shown.some((s) => same(s, spot))) {
      setShown(shown.filter((s) => !same(s, spot)))
      if (last && same(last, spot)) setLast(null)
    } else {
      setShown([...shown, spot])
      setLast(spot)
    }
  }

  const dots: Dot[] = shown.map((s) => {
    const pc = pcAt(tuning, s.string, s.fret)
    const c = noteColor(pc)
    return {
      ...s,
      state: 'note',
      label: noteName(pc, sharps),
      fill: c.fill,
      border: c.border,
      active: !!last && same(last, s),
      onClick: () => toggle(s),
    }
  })

  return (
    <>
      <p className="prompt">
        {last ? (
          <>
            {stringName(tuning, last.string)}, fret {last.fret}:
            <span
              className="note-chip"
              style={{ background: noteColor(pcAt(tuning, last.string, last.fret)).fill, borderColor: noteColor(pcAt(tuning, last.string, last.fret)).border }}
            >
              {noteName(pcAt(tuning, last.string, last.fret), sharps)}
            </span>
          </>
        ) : (
          'Tap any fret on any string to see its note.'
        )}
      </p>

      <div className="board-scroll">
        <Fretboard
          tuning={tuning}
          fretCount={fretCount}
          minFret={0}
          maxFret={fretCount}
          dots={dots}
          canPick={(s, f) => !shown.some((x) => x.string === s && x.fret === f)}
          onPick={(string, fret) => toggle({ string, fret })}
        />
      </div>

      <div className="score-row">
        <span className="muted">Tap a note again to hide it.</span>
        <button
          className="pill next"
          disabled={shown.length === 0}
          onClick={() => {
            setShown([])
            setLast(null)
          }}
        >
          Clear
        </button>
      </div>
    </>
  )
}
