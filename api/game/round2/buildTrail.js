/**
 * { "type": "buildTrail", "runs": number of runs, "goal": "longest" or
 *   "shortest", "includes": optional rule (see runRules.js) }
 * Build a downhill trail of exactly that many runs, one run at a time.
 * Each new run must join the trail at one end: it leads into the top run,
 * or the bottom run leads into it. A run on the trail stays there. With
 * "includes", the finished trail must hold a run that passes the rule.
 * Score: the trail's length in metres (the sum of its run lengths).
 * A player with no run left that fits can give up; that ranks last.
 */
const { bestTrailOf, isDownhillTrail } = require('../trailRoute')
const { readRule } = require('./runRules')
const { runs, runById, graph, shapes, publicRun } = require('./mountain')

const GOALS = ['longest', 'shortest']
// Rank for a player who gave up: below every finished trail.
const GAVE_UP_RANK = 1000000000

const lengthOf = (ids) =>
  ids.reduce((sum, id) => sum + runById.get(id).length, 0)

const prepare = (date, game) => {
  if (!Number.isInteger(game.runs) || game.runs < 2 || game.runs > 8) {
    throw new Error(`${date}: "runs" must be a whole number from 2 to 8`)
  }
  if (!GOALS.includes(game.goal)) {
    throw new Error(`${date}: "goal" must be ${GOALS.join(' or ')}`)
  }
  const rule = game.includes ? readRule(date, game.includes) : null
  const holdsRule = (ids) =>
    !rule || ids.some((id) => rule.matches(runById.get(id)))
  const sign = game.goal === 'longest' ? 1 : -1
  const best = bestTrailOf(graph, shapes.topOf, {
    runs: game.runs,
    score: (ids) => sign * lengthOf(ids),
    accept: holdsRule
  })
  if (!best) throw new Error(`${date}: no trail fits this game`)
  return {
    description: {
      type: 'buildTrail',
      runs: game.runs,
      goal: game.goal,
      includes: rule ? { [rule.key]: rule.value } : null,
      subtitle:
        `Make the ${game.goal} trail of ${game.runs} runs` +
        (rule ? ` that includes ${rule.describeOne}` : '')
    },
    rule,
    holdsRule,
    bestTrail: best.trail
  }
}

/**
 * The trail after adding `id`, or a reason it does not fit.
 * Returns { trail } or { reason }.
 */
const addRun = (game, trail, id) => {
  if (trail.includes(id)) return { reason: 'is already on your trail' }
  const options =
    trail.length === 0
      ? [[id]]
      : [
          [...trail, id],
          [id, ...trail]
        ]
  const next = options.find((ids) => isDownhillTrail(graph, shapes.topOf, ids))
  if (!next)
    return { reason: 'does not join the top or the bottom of your trail' }
  if (next.length === game.description.runs && !game.holdsRule(next)) {
    return {
      reason: `does not finish the trail: it needs ${game.rule.describeOne}`
    }
  }
  return { trail: next }
}

/**
 * guesses: run ids in the order the player named them. A run that does
 * not fit is not added; `rejected` tells why, for the newest guess only.
 * finished: the player gave up (the round is over before the trail is).
 */
const check = (game, guesses, finished) => {
  const target = game.description.runs
  let trail = []
  let rejected = null
  ;(Array.isArray(guesses) ? guesses : []).forEach((id) => {
    if (!runById.has(id) || trail.length === target) return
    const added = addRun(game, trail, id)
    rejected = added.reason
      ? { run: publicRun(id), reason: added.reason }
      : null
    if (added.trail) trail = added.trail
  })
  const complete = trail.length === target
  const gaveUp = Boolean(finished) && !complete
  const done = complete || gaveUp
  const stuck =
    !done &&
    trail.length > 0 &&
    !runs.some((run) => addRun(game, trail, run.id).trail)
  return {
    trail: trail.map(publicRun),
    metres: lengthOf(trail),
    complete,
    gaveUp,
    done,
    stuck,
    rejected,
    best: done
      ? {
          trail: game.bestTrail.map(publicRun),
          metres: lengthOf(game.bestTrail)
        }
      : undefined
  }
}

const score = (game, state) => {
  if (state.gaveUp)
    return { rankPrimary: GAVE_UP_RANK, result: { gaveUp: true } }
  if (!state.complete) return null
  return {
    rankPrimary:
      game.description.goal === 'longest' ? -state.metres : state.metres,
    result: { metres: state.metres, best: state.best.metres }
  }
}

module.exports = { prepare, check, score }
