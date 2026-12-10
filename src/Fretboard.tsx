import { Fragment, type CSSProperties, type ReactNode } from 'react'
import { G, boardWidth, centerX, centerY, column, rowOf } from './geometry'
import { noteColor, noteName, pcOf } from './music'
import TimerRing from './TimerRing'

export type DotState = 'question' | 'correct' | 'wrong' | 'note'

export interface Dot {
  string: number
  fret: number
  state: DotState
  label: string
  /** Custom colours (used for plain note dots). */
  fill?: string
  border?: string
  /** Highlight ring, e.g. the most recently tapped note. */
  active?: boolean
  /** Countdown ring around the dot, in seconds; timerKey restarts it. */
  timer?: number
  timerKey?: number
  onClick?: () => void
}

interface Props {
  tuning: number[]
  fretCount: number
  minFret: number
  maxFret: number
  dots: Dot[]
  highlightFret?: number
  highlightString?: number
  /** Strings in play; the others are dimmed. Missing means all. */
  activeStrings?: number[]
  canPick?: (string: number, fret: number) => boolean
  onPick?: (string: number, fret: number) => void
  children?: ReactNode
}

const SINGLE_INLAYS = [3, 5, 7, 9, 15, 17, 19, 21]
const DOUBLE_INLAYS = [12, 24]

export default function Fretboard(props: Props) {
  const { tuning, fretCount, minFret, maxFret, dots, highlightFret, highlightString, activeStrings, canPick, onPick, children } = props
  const n = tuning.length
  const width = boardWidth(fretCount)
  const boardH = n * G.row
  const frets = Array.from({ length: fretCount + 1 }, (_, f) => f)
  const strings = Array.from({ length: n }, (_, s) => s)
  const lineBelowRow = (row: number) => (row + 1) * G.row

  return (
    <div className="board" style={{ width, height: boardH + G.numbers }}>
      <div className="wood" style={{ left: G.label + G.open, width: width - G.label - G.open, height: boardH }} />
      <div className="open-area" style={{ left: G.label, width: G.open, height: boardH }} />
      <div className="nut" style={{ left: G.label + G.open, width: G.nut, height: boardH }} />

      {frets.slice(1).map((f) => (
        <div key={f} className="fret-wire" style={{ left: column(f).right - 2, height: boardH }} />
      ))}

      {frets
        .filter((f) => SINGLE_INLAYS.includes(f))
        .map((f) => (
          <div key={f} className="inlay" style={{ left: centerX(f), top: lineBelowRow(Math.floor((n - 2) / 2)) }} />
        ))}
      {frets
        .filter((f) => DOUBLE_INLAYS.includes(f))
        .map((f) => (
          <Fragment key={f}>
            <div className="inlay" style={{ left: centerX(f), top: lineBelowRow(1) }} />
            <div className="inlay" style={{ left: centerX(f), top: lineBelowRow(n - 3) }} />
          </Fragment>
        ))}

      {highlightFret !== undefined && (
        <div
          className="highlight"
          style={{
            left: column(highlightFret).left + 4,
            width: column(highlightFret).right - column(highlightFret).left - 8,
            top: 0,
            height: boardH,
          }}
        />
      )}
      {highlightString !== undefined && (
        <div
          className="highlight"
          style={{ top: rowOf(highlightString, n) * G.row + 5, height: G.row - 10, left: G.label + 2, width: width - G.label - 4 }}
        />
      )}

      {strings.map((s) => {
        // Lower strings are wound (ridged and thick), upper ones plain steel.
        const wound = tuning[s] < 55
        const thick = wound ? 3.4 + ((n - 1 - s) / (n - 1)) * 2.2 : 1.3 + ((n - 1 - s) / (n - 1)) * 1.2
        const pc = pcOf(tuning[s])
        const c = noteColor(pc)
        return (
          <Fragment key={s}>
            <div
              className={`string ${wound ? 'wound' : 'plain'}`}
              style={{ top: centerY(s, n) - thick / 2, height: thick, left: G.label - 4, width: width - G.label + 4 }}
            />
            <div className={`string-label${activeStrings && !activeStrings.includes(s) ? ' off' : ''}`} style={{ top: centerY(s, n) - 15, background: c.fill, borderColor: c.border }}>
              {noteName(pc)}
            </div>
          </Fragment>
        )
      })}

      {activeStrings &&
        strings
          .filter((s) => !activeStrings.includes(s))
          .map((s) => (
            <div
              key={`off-${s}`}
              className="string-off"
              style={{ top: rowOf(s, n) * G.row, height: G.row, left: G.label + G.open, width: width - G.label - G.open }}
            />
          ))}

      {frets
        .filter((f) => f < minFret || f > maxFret)
        .map((f) => (
          <div
            key={f}
            className="out-of-range"
            style={{ left: column(f).left, width: column(f).right - column(f).left, height: boardH }}
          />
        ))}

      {onPick &&
        strings.flatMap((s) =>
          frets
            .filter((f) => canPick?.(s, f) ?? true)
            .map((f) => (
              <button
                key={`${s}-${f}`}
                className="hit"
                aria-label={`String ${n - s}, fret ${f}`}
                style={{
                  left: column(f).left,
                  width: column(f).right - column(f).left,
                  top: rowOf(s, n) * G.row,
                  height: G.row,
                }}
                onClick={() => onPick(s, f)}
              />
            )),
        )}

      {dots.map((d) => {
        const style: CSSProperties = {
          left: centerX(d.fret),
          top: centerY(d.string, n),
          ...(d.fill ? { background: d.fill, borderColor: d.border, color: '#172026' } : {}),
        }
        const cls = `dot ${d.state}${d.active ? ' active' : ''}`
        return d.onClick ? (
          <button key={`${d.string}-${d.fret}`} className={cls} style={style} onClick={d.onClick} aria-label={d.state === 'note' ? `Hide ${d.label}` : 'Identify this note'}>
            {d.label}
          </button>
        ) : (
          <div key={`${d.string}-${d.fret}`} className={cls} style={style}>
            {d.label}
            {d.timer ? <TimerRing key={d.timerKey} seconds={d.timer} /> : null}
          </div>
        )
      })}

      {frets.map((f) => (
        <div key={f} className={`fret-number ${f === highlightFret ? 'on' : ''}`} style={{ left: centerX(f), top: boardH + 8 }}>
          {f}
        </div>
      ))}

      {children}
    </div>
  )
}
