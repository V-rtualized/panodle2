/**
 * Downhill trails through the run map.
 *
 * graph: Map(run id -> Map(next run id -> { leave, join })), the heights
 * where you leave a run and join the next (see linkHeights.js).
 * A trail starts at the top of its first run. From a run you joined at
 * height h you can take a link that leaves at h or lower. So a trail never
 * goes back up a run.
 */

// Heights from the grid can be a few metres wrong; a link this much above
// the join point still counts.
const HEIGHT_TOLERANCE_METRES = 10

/**
 * The trail from `from` to `to` with the fewest runs between them, as a
 * list of run ids with both ends, or null when there is none.
 * allowed(id) limits the runs between the ends (default: every run).
 */
const findTrail = (graph, topOf, from, to, allowed = () => true) => {
  if (from === to || !graph.has(from)) return null
  const start = { id: from, height: topOf(from), previous: null }
  const seen = new Map([[from, start.height]])
  const queue = [start]
  while (queue.length > 0) {
    const step = queue.shift()
    if (step.id === to) {
      const trail = []
      for (let at = step; at; at = at.previous) trail.unshift(at.id)
      return trail
    }
    const links = graph.get(step.id) ?? new Map()
    links.forEach(({ leave, join }, next) => {
      if (leave > step.height + HEIGHT_TOLERANCE_METRES) return
      if (next !== to && !allowed(next)) return
      // A run joined higher up gives every choice a lower join gives.
      if (seen.has(next) && seen.get(next) >= join) return
      seen.set(next, join)
      queue.push({ id: next, height: join, previous: step })
    })
  }
  return null
}

module.exports = { findTrail, HEIGHT_TOLERANCE_METRES }
