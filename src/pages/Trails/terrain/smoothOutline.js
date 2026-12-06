import { outlineEdges } from './meshOutline'

// Taubin smoothing: a shrinking step then a slightly larger growing step,
// so the outline loses its grid steps without pulling inward overall.
const SHRINK = 0.5
const GROW = -0.53
const ROUNDS = 12
// No outline point moves further than this from its grid position.
const MAX_SHIFT_CELLS = 0.7

/**
 * New grid positions for the outline vertices of a grid mesh, smoothed so
 * the cut edge follows a curve instead of the 30 m grid steps.
 * Vertex i sits at grid (column, row) = (i % columns, floor(i / columns)).
 * Returns Map(vertex -> [column, row]). Vertices where the outline touches
 * itself (two edges in or out) stay in place.
 */
export const smoothOutline = (index, columns) => {
  const next = new Map()
  const previous = new Map()
  const pinned = new Set()
  outlineEdges(index).forEach(([from, to]) => {
    if (next.has(from)) pinned.add(from)
    if (previous.has(to)) pinned.add(to)
    next.set(from, to)
    previous.set(to, from)
  })

  const home = (vertex) => [vertex % columns, Math.floor(vertex / columns)]
  let positions = new Map([...next.keys()].map((v) => [v, home(v)]))

  const step = (weight) => {
    const moved = new Map()
    positions.forEach(([column, row], vertex) => {
      const before = positions.get(previous.get(vertex))
      const after = positions.get(next.get(vertex))
      if (pinned.has(vertex) || !before || !after) {
        moved.set(vertex, [column, row])
        return
      }
      const targetColumn = (before[0] + after[0]) / 2
      const targetRow = (before[1] + after[1]) / 2
      moved.set(vertex, [
        column + weight * (targetColumn - column),
        row + weight * (targetRow - row)
      ])
    })
    positions = moved
  }

  for (let round = 0; round < ROUNDS; round++) {
    step(SHRINK)
    step(GROW)
  }

  positions.forEach(([column, row], vertex) => {
    const [homeColumn, homeRow] = home(vertex)
    const shift = Math.hypot(column - homeColumn, row - homeRow)
    if (shift > MAX_SHIFT_CELLS) {
      const scale = MAX_SHIFT_CELLS / shift
      positions.set(vertex, [
        homeColumn + (column - homeColumn) * scale,
        homeRow + (row - homeRow) * scale
      ])
    }
  })
  return positions
}
