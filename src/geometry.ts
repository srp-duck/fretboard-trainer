// Geometry (px). The board keeps a fixed width and scrolls sideways on small screens.
export const G = {
  label: 44,
  open: 62,
  nut: 12,
  fret: 78,
  row: 50,
  numbers: 40,
}

const fretStart = G.label + G.open + G.nut

export function boardWidth(fretCount: number) {
  return fretStart + fretCount * G.fret + 8
}

export function column(fret: number) {
  if (fret === 0) return { left: G.label, right: G.label + G.open }
  return { left: fretStart + (fret - 1) * G.fret, right: fretStart + fret * G.fret }
}

export const centerX = (fret: number) => {
  const c = column(fret)
  return (c.left + c.right) / 2
}

/** Row 0 is drawn at the top: the highest-pitched string, like tab. */
export const rowOf = (string: number, stringCount: number) => stringCount - 1 - string
export const centerY = (string: number, stringCount: number) => rowOf(string, stringCount) * G.row + G.row / 2
