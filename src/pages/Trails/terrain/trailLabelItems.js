import { LIFT_METRES_ABOVE_GROUND, toDrapedLine } from './buildTrailLines'

// Points kept per line to measure its length on screen.
const SCREEN_SAMPLES = 9

const distance = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])

const lineLength = (line) =>
  line.slice(1).reduce((sum, point, i) => sum + distance(line[i], point), 0)

/** The point at `along` scene units from the start of the line. */
const pointAlong = (line, along) => {
  let walked = 0
  for (let i = 1; i < line.length; i += 1) {
    const step = distance(line[i - 1], line[i])
    if (walked + step >= along && step > 0) {
      const t = (along - walked) / step
      return line[i - 1].map(
        (value, axis) => value + (line[i][axis] - value) * t
      )
    }
    walked += step
  }
  return line[line.length - 1]
}

/** Anchor at the middle of the line, and points to measure it on screen. */
const middleOf = (line) => {
  const length = lineLength(line)
  return {
    length,
    anchor: pointAlong(line, length / 2),
    samples: Array.from({ length: SCREEN_SAMPLES }, (_, i) =>
      pointAlong(line, (length * i) / (SCREEN_SAMPLES - 1))
    )
  }
}

const liftItems = (lifts, projection) =>
  lifts
    .filter((lift) => lift.name)
    .map((lift) => {
      const line = lift.line.map((point) =>
        projection.toScene(point, LIFT_METRES_ABOVE_GROUND)
      )
      return {
        key: `lift:${lift.name}`,
        kind: 'lift',
        name: lift.name,
        lines: [line],
        ...middleOf(line)
      }
    })

/**
 * One item per group of pieces. The label sits on the longest piece; the
 * highlight covers every piece in the group. A group without a difficulty
 * takes the longest piece's difficulty.
 */
const runItems = (groups, projection) =>
  groups
    .filter((group) => group.pieces.length > 0)
    .map(({ key, name, difficulty, pieces }) => {
      const lines = pieces.map((piece) => toDrapedLine(piece.line, projection))
      const lengths = lines.map(lineLength)
      const longest = lengths.indexOf(Math.max(...lengths))
      return {
        key,
        kind: 'run',
        name,
        difficulty: difficulty ?? pieces[longest].difficulty,
        lines,
        ...middleOf(lines[longest])
      }
    })

/** Groups OpenStreetMap pieces by their name. */
const groupsByName = (pieces) => {
  const piecesByName = new Map()
  pieces
    .filter((piece) => piece.name)
    .forEach((piece) =>
      piecesByName.set(piece.name, [
        ...(piecesByName.get(piece.name) ?? []),
        piece
      ])
    )
  return [...piecesByName].map(([name, named]) => ({
    key: `name:${name}`,
    name,
    pieces: named
  }))
}

/** Groups pieces into the game's runs, keyed "run:<id>" like the run map. */
const groupsByGameRun = (pieces, gameRuns) => {
  const pieceById = new Map(pieces.map((piece) => [piece.osmId, piece]))
  return gameRuns.map((run) => ({
    key: run.key,
    name: run.name,
    difficulty: run.difficulty,
    pieces: run.osmIds.map((id) => pieceById.get(id)).filter(Boolean)
  }))
}

/**
 * One label per zone, at the point build_zones.py chose. Zones have no
 * lines, so they cannot be hovered.
 */
export const buildZoneLabelItems = (metadata, projection) =>
  (metadata.zones?.zones ?? []).map((zone) => {
    const anchor = projection.toScene(zone.label, 40)
    return {
      key: `zone:${zone.name}`,
      kind: 'zone',
      name: zone.name,
      color: zone.color,
      lines: [],
      length: 0,
      anchor,
      samples: [anchor]
    }
  })

/**
 * Items for every named lift and run, lifts first, then the longest runs
 * first. The order is the order labels claim space on screen.
 * Runs are grouped by OpenStreetMap name, or by the game's runs when
 * gameRuns ([{key, name, difficulty, osmIds}]) is given.
 */
export const buildTrailLabelItems = (trails, projection, gameRuns = null) => {
  const byLength = (a, b) => b.length - a.length
  const groups = gameRuns
    ? groupsByGameRun(trails.runs, gameRuns)
    : groupsByName(trails.runs)
  return [
    ...liftItems(trails.lifts, projection).sort(byLength),
    ...runItems(groups, projection).sort(byLength)
  ]
}
