/**
 * Makes a "higher or lower" schedule entry for a date: the same date
 * always gives the same game. Used by scripts/round2/make-higher-lower.js;
 * the schedule keeps the result, so a later change to the run data cannot
 * change a game that is already out (the server's check at start would
 * stop instead).
 */
const { runs } = require('./mountain')
const {
  MEASURES,
  GAPS,
  bandFor,
  gapIn,
  inBand,
  isUsable
} = require('./higherLower')

/** A small seeded random number generator (mulberry32). */
const randomFor = (text) => {
  let seed = [...text].reduce(
    (hash, char) => Math.imul(hash ^ char.charCodeAt(0), 16777619),
    2166136261
  )
  return () => {
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const pickFrom = (random, list) => list[Math.floor(random() * list.length)]

const shuffled = (random, list) => {
  const copy = [...list]
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1))
    ;[copy[i], copy[j]] = [copy[j], copy[i]]
  }
  return copy
}

/**
 * The game for `date`: one round is by year, round 1 or round 2; the other
 * two use other measures. Taynton Bowl runs are never used. `avoid`: run ids not to use (for example those of
 * nearby dates). Throws when no game fits after many tries.
 */
const makeHigherLower = (date, avoid = []) => {
  const random = randomFor(`higherLower:${date}`)
  const skip = new Set(avoid)
  const allIds = runs
    .map((run) => run.id)
    .filter((id) => !skip.has(id) && isUsable(id))
  const others = Object.keys(MEASURES).filter((by) => by !== 'year')
  for (let attempt = 0; attempt < 500; attempt += 1) {
    const bys = shuffled(random, others).slice(0, GAPS.length - 1)
    bys.splice(Math.floor(random() * 2), 0, 'year')
    // A run's top and bottom go together, so a game uses one of them.
    if (bys.includes('top') && bys.includes('bottom')) continue
    const asks = bys.map(() => pickFrom(random, ['higher', 'lower']))
    const chosen = [pickFrom(random, allIds)]
    let carried = chosen[0]
    let ok = true
    for (let index = 0; index < GAPS.length && ok; index += 1) {
      const measure = MEASURES[bys[index]]
      const { valueOf } = measure
      const options = allIds.filter(
        (id) =>
          !chosen.includes(id) &&
          valueOf(id) > 0 &&
          valueOf(carried) > 0 &&
          inBand(
            gapIn(measure, valueOf(carried), valueOf(id)),
            bandFor(measure, index)
          )
      )
      if (options.length === 0) {
        ok = false
        break
      }
      const next = pickFrom(random, options)
      chosen.push(next)
      const higherWins = valueOf(carried) > valueOf(next)
      carried = (asks[index] === 'higher') === higherWins ? carried : next
    }
    if (!ok) continue
    // Round 1's two runs in a random order, so runs[0] is not always the
    // one that goes on.
    if (random() < 0.5) [chosen[0], chosen[1]] = [chosen[1], chosen[0]]
    return {
      type: 'higherLower',
      runs: chosen,
      rounds: bys.map((by, index) => ({ by, ask: asks[index] }))
    }
  }
  throw new Error(`${date}: no higher or lower game fits`)
}

module.exports = { makeHigherLower }
