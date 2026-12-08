import { memo } from 'react'

export type MarkerKind = 'target' | 'correct' | 'wrong' | 'reveal' | 'found'

export interface Marker {
  string: number
  fret: number
  kind: MarkerKind
  label?: string
  /** Optional fill override (used for the accuracy heatmap). */
  fill?: string
}

interface Props {
  stringCount: number
  fretCount: number
  minFret: number
  maxFret: number
  activeStrings: number[]
  markers: Marker[]
  leftHanded: boolean
  lowStringOnTop: boolean
  showFretNumbers: boolean
  showInlays: boolean
  stringLabels: string[]
  onPick?: (string: number, fret: number) => void
}

const OPEN_W = 56
const BOARD_W = 1000
const PAD_X = 30
const ROW_H = 40
const PAD_Y = 26
const NUMBERS_H = 26

const SINGLE_INLAYS = [3, 5, 7, 9, 15, 17, 19, 21]
const DOUBLE_INLAYS = [12, 24]

/** x of fret wire f (0 = nut), blending real fret spacing with equal spacing so high frets stay clickable. */
function wireX(f: number, fretCount: number) {
  const real = (1 - Math.pow(2, -f / 12)) / (1 - Math.pow(2, -fretCount / 12))
  const linear = f / fretCount
  return OPEN_W + (0.55 * real + 0.45 * linear) * BOARD_W
}

function Fretboard(props: Props) {
  const {
    stringCount,
    fretCount,
    minFret,
    maxFret,
    activeStrings,
    markers,
    leftHanded,
    lowStringOnTop,
    showFretNumbers,
    showInlays,
    stringLabels,
    onPick,
  } = props

  const width = OPEN_W + BOARD_W + PAD_X * 2
  const boardH = (stringCount - 1) * ROW_H
  const height = boardH + PAD_Y * 2 + (showFretNumbers ? NUMBERS_H : 0)

  const mx = (x: number) => (leftHanded ? width - x : x)
  const X = (x: number) => mx(x + PAD_X)
  const rowOf = (s: number) => (lowStringOnTop ? s : stringCount - 1 - s)
  const Y = (s: number) => PAD_Y + rowOf(s) * ROW_H
  const noteX = (f: number) =>
    f === 0 ? X(OPEN_W / 2 - 6) : X((wireX(f - 1, fretCount) + wireX(f, fretCount)) / 2)

  const boardLeft = Math.min(X(OPEN_W), X(OPEN_W + BOARD_W))
  const midY = PAD_Y + boardH / 2

  // Shade frets outside the quiz range
  const shades: { x: number; w: number }[] = []
  const shadeRange = (from: number, to: number) => {
    if (from > to) return
    const a = from === 0 ? 0 : wireX(from - 1, fretCount)
    const b = wireX(to, fretCount)
    const x1 = X(a)
    const x2 = X(b)
    shades.push({ x: Math.min(x1, x2), w: Math.abs(x2 - x1) })
  }
  shadeRange(0, minFret - 1)
  shadeRange(maxFret + 1, fretCount)

  return (
    <svg
      className="fretboard"
      viewBox={`0 0 ${width} ${height}`}
      role="img"
      aria-label="Guitar fretboard"
    >
      <defs>
        <linearGradient id="wood" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#5b3a24" />
          <stop offset="1" stopColor="#3f2716" />
        </linearGradient>
      </defs>

      <rect
        x={boardLeft}
        y={PAD_Y - 14}
        width={BOARD_W}
        height={boardH + 28}
        rx={4}
        fill="url(#wood)"
      />

      {showInlays &&
        SINGLE_INLAYS.filter((f) => f <= fretCount).map((f) => (
          <circle key={f} cx={noteX(f)} cy={midY} r={7} className="inlay" />
        ))}
      {showInlays &&
        DOUBLE_INLAYS.filter((f) => f <= fretCount).map((f) => (
          <g key={f}>
            <circle cx={noteX(f)} cy={PAD_Y + ROW_H * 0.9} r={7} className="inlay" />
            <circle cx={noteX(f)} cy={PAD_Y + boardH - ROW_H * 0.9} r={7} className="inlay" />
          </g>
        ))}

      {Array.from({ length: fretCount + 1 }, (_, f) => (
        <line
          key={f}
          x1={X(wireX(f, fretCount))}
          x2={X(wireX(f, fretCount))}
          y1={PAD_Y - 14}
          y2={PAD_Y + boardH + 14}
          className={f === 0 ? 'nut' : 'fret-wire'}
        />
      ))}

      {shades.map((s, i) => (
        <rect key={i} x={s.x} y={PAD_Y - 16} width={s.w} height={boardH + 32} className="shade" />
      ))}

      {Array.from({ length: stringCount }, (_, s) => {
        const active = activeStrings.includes(s)
        const thickness = 1 + ((stringCount - 1 - s) / Math.max(1, stringCount - 1)) * 2.4
        return (
          <g key={s}>
            <line
              x1={X(4)}
              x2={X(OPEN_W + BOARD_W)}
              y1={Y(s)}
              y2={Y(s)}
              strokeWidth={thickness}
              className={active ? 'string' : 'string inactive'}
            />
            <text
              x={leftHanded ? width - 10 : 10}
              y={Y(s) + 4}
              className="string-label"
              textAnchor={leftHanded ? 'end' : 'start'}
            >
              {stringLabels[s]}
            </text>
          </g>
        )
      })}

      {showFretNumbers &&
        Array.from({ length: fretCount + 1 }, (_, f) => (
          <text
            key={f}
            x={noteX(f)}
            y={PAD_Y + boardH + 14 + NUMBERS_H - 6}
            textAnchor="middle"
            className={
              'fret-number' +
              (SINGLE_INLAYS.includes(f) || DOUBLE_INLAYS.includes(f) ? ' strong' : '')
            }
          >
            {f}
          </text>
        ))}

      {markers.map((m, i) => (
        <g key={`${m.string}-${m.fret}-${m.kind}-${i}`} className={`marker ${m.kind}`}>
          <circle cx={noteX(m.fret)} cy={Y(m.string)} r={14} style={m.fill ? { fill: m.fill } : undefined} />
          {m.label && (
            <text x={noteX(m.fret)} y={Y(m.string) + 4.5} textAnchor="middle">
              {m.label}
            </text>
          )}
        </g>
      ))}

      {onPick &&
        Array.from({ length: stringCount }, (_, s) =>
          Array.from({ length: fretCount + 1 }, (_, f) => {
            if (f < minFret || f > maxFret || !activeStrings.includes(s)) return null
            const a = f === 0 ? 0 : wireX(f - 1, fretCount)
            const b = wireX(f, fretCount)
            const x1 = X(a)
            const x2 = X(b)
            return (
              <rect
                key={`${s}-${f}`}
                x={Math.min(x1, x2)}
                y={Y(s) - ROW_H / 2}
                width={Math.abs(x2 - x1)}
                height={ROW_H}
                className="hit"
                onClick={() => onPick(s, f)}
              />
            )
          }),
        )}
    </svg>
  )
}

export default memo(Fretboard)
