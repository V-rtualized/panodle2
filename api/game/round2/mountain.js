/**
 * What every round 2 game type shares: the game's runs, their shapes on the
 * mountain, and the downhill run graph.
 */
const { runs } = require('../../data/osm-runs.json')
const { buildRunGraph } = require('../runGraph')
const { loadRunShapes, meetingHeights } = require('../linkHeights')

const runById = new Map(runs.map((run) => [run.id, run]))
const shapes = loadRunShapes(runs)
const graph = buildRunGraph(shapes, meetingHeights)

/** What a player may see of a run. */
const publicRun = (id) => {
  const run = runById.get(id)
  return { id: run.id, name: run.name, difficulty: run.difficulty }
}

/** Throws when a schedule entry names a run the game does not have. */
const checkRunIds = (date, ids) =>
  ids.forEach((id) => {
    if (!runById.has(id)) throw new Error(`${date}: unknown run id "${id}"`)
  })

/** Unique, known run ids, in the order given. */
const cleanRunIds = (ids) => [
  ...new Set((Array.isArray(ids) ? ids : []).filter((id) => runById.has(id)))
]

/** Mean distance from each of `from`'s points to the nearest of `to`'s. */
const meanNearest = (from, to) =>
  from.reduce(
    (sum, p) =>
      sum + Math.min(...to.map((q) => Math.hypot(p.x - q.x, p.y - q.y))),
    0
  ) / from.length

/**
 * How far apart two runs are on the ground, in whole metres: the average
 * gap between their lines, taken both ways (each run's points to the
 * other run, then the mean of the two). 0 only for the same run. Runs that
 * touch at one end still score their average gap, so a neighbour of the
 * right run is not counted as right; a run that goes right beside the
 * answer the whole way scores low.
 */
const averageGap = (a, b) => {
  if (a === b) return 0
  const pointsA = shapes.pointsOf(a)
  const pointsB = shapes.pointsOf(b)
  const mean =
    (meanNearest(pointsA, pointsB) + meanNearest(pointsB, pointsA)) / 2
  // Two different runs are never 0 m apart, even if their lines overlap.
  return Math.max(1, Math.round(mean))
}

const formatSeconds = (seconds) =>
  `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`

// A timed game's limit when its schedule entry gives none: 5 minutes.
const DEFAULT_SECONDS = 300

/** A schedule entry's "seconds", or the default; throws when invalid. */
const readSeconds = (date, game) => {
  if (!('seconds' in game)) return DEFAULT_SECONDS
  if (!Number.isInteger(game.seconds) || game.seconds < 10) {
    throw new Error(`${date}: seconds must be a whole number, 10 or more`)
  }
  return game.seconds
}

module.exports = {
  runs,
  runById,
  shapes,
  graph,
  publicRun,
  checkRunIds,
  cleanRunIds,
  averageGap,
  formatSeconds,
  readSeconds
}
