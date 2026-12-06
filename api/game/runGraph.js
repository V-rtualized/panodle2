/**
 * Where each run leads, from the checked run map.
 *
 * The run map editor saves only the lists a person changed
 * (api/data/run-map.json); every other list is the suggestion in
 * public/terrain/run-map-suggestions.json. "Run leads to lift" means the run
 * ends at the lift's top, so it leads to every run from that top.
 */
const path = require('path')

const ROOT = path.join(__dirname, '..', '..')

const loadContinuations = () => {
  const { suggestions } = require(
    path.join(ROOT, 'public', 'terrain', 'run-map-suggestions.json')
  )
  const { continuations } = require(
    path.join(ROOT, 'api', 'data', 'run-map.json')
  )
  return { ...suggestions, ...continuations }
}

const runIdOf = (key) => (key.startsWith('run:') ? key.slice(4) : null)

/**
 * Map(run id -> Map(next run id -> { leave, join })), with the heights
 * where you leave the run and join the next one (see linkHeights.js).
 * A lift in a list stands for the runs from that lift's top: you leave at
 * the bottom of the run and join at the top of the next. When a run leads
 * to the next one both ways, the lift link is kept, as it allows more.
 */
const buildRunGraph = (
  shapes,
  meetingHeights,
  continuations = loadContinuations()
) => {
  const graph = new Map()
  Object.entries(continuations).forEach(([key, targets]) => {
    const id = runIdOf(key)
    if (!id) return
    const links = new Map()
    targets.forEach((target) => {
      if (target.startsWith('lift:')) {
        ;(continuations[target] ?? [])
          .map(runIdOf)
          .filter((next) => next && next !== id)
          .forEach((next) =>
            links.set(next, {
              leave: shapes.bottomOf(id),
              join: shapes.topOf(next)
            })
          )
        return
      }
      const next = runIdOf(target)
      if (!next || next === id || links.has(next)) return
      const heights = meetingHeights(shapes.pointsOf(id), shapes.pointsOf(next))
      if (heights) links.set(next, { leave: heights.leave, join: heights.join })
    })
    graph.set(id, links)
  })
  return graph
}

module.exports = { buildRunGraph }
