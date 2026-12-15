/**
 * { "type": "higherLower", "runs": [4 run ids],
 *   "rounds": [{ "by": measure, "ask": "higher" | "lower" } x 3] }
 * measure: "length" | "drop" | "steepness" | "top" | "bottom".
 * Three rounds. Each shows two runs and asks which is higher (or lower) in
 * that round's measure. Round 1 is runs[0] against runs[1]. The right run
 * of each round goes on to the next one, against the next new run, even
 * when the player picked wrong. Each round uses a different measure.
 * The two runs of a round are about 20%, then 10%, then 5% apart (the
 * bigger value over the smaller one; see GAPS), so it gets harder. The
 * schedule is checked against these gaps when the server starts.
 * One pick per round. Score: how many picks were right (0 to 3). The
 * next round's runs show only once the last pick is in, since the run
 * that goes on would give the answer away. No map.
 */
const { runById, shapes, publicRun, checkRunIds } = require('./mountain')

const MEASURES = {
  length: {
    valueOf: (id) => runById.get(id).length,
    unit: 'm',
    higher: 'Which run is longer?',
    lower: 'Which run is shorter?'
  },
  drop: {
    valueOf: (id) => Math.round(shapes.topOf(id) - shapes.bottomOf(id)),
    unit: 'm',
    higher: 'Which run has more vertical drop?',
    lower: 'Which run has less vertical drop?'
  },
  steepness: {
    valueOf: (id) => runById.get(id).max_slope,
    unit: '°',
    higher: 'Which run is steeper at its steepest?',
    lower: 'Which run is less steep at its steepest?'
  },
  top: {
    valueOf: (id) => Math.round(shapes.topOf(id)),
    unit: 'm',
    higher: 'Which run starts higher up?',
    lower: 'Which run starts lower down?'
  },
  bottom: {
    valueOf: (id) => Math.round(shapes.bottomOf(id)),
    unit: 'm',
    higher: 'Which run ends higher up?',
    lower: 'Which run ends lower down?'
  }
}

// Each round's target gap, and how far from it a pair may be. 0.2 means
// the bigger value is 20% more than the smaller one.
const GAPS = [
  { target: 0.2, min: 0.16, max: 0.24 },
  { target: 0.1, min: 0.08, max: 0.12 },
  { target: 0.05, min: 0.04, max: 0.06 }
]
const ROUNDS = GAPS.length
const ASKS = ['higher', 'lower']

/** How far apart two values are: the bigger over the smaller, minus 1. */
const gapOf = (a, b) => Math.max(a, b) / Math.min(a, b) - 1

const inBand = (gap, band) => gap >= band.min && gap <= band.max

const prepare = (date, game) => {
  const ids = game.runs
  if (!Array.isArray(ids) || ids.length !== ROUNDS + 1) {
    throw new Error(`${date}: "runs" must list ${ROUNDS + 1} run ids`)
  }
  checkRunIds(date, ids)
  if (new Set(ids).size !== ids.length) {
    throw new Error(`${date}: a run is listed twice`)
  }
  if (!Array.isArray(game.rounds) || game.rounds.length !== ROUNDS) {
    throw new Error(`${date}: "rounds" must list ${ROUNDS} rounds`)
  }
  const used = new Set()
  let carried = ids[0]
  const rounds = game.rounds.map(({ by, ask }, index) => {
    const measure = MEASURES[by]
    if (!measure) {
      throw new Error(
        `${date}: round ${index + 1}: "by" must be one of ${Object.keys(MEASURES).join(', ')}`
      )
    }
    if (used.has(by)) {
      throw new Error(`${date}: each round must use a different measure`)
    }
    used.add(by)
    if (!ASKS.includes(ask)) {
      throw new Error(
        `${date}: round ${index + 1}: "ask" must be higher or lower`
      )
    }
    const pair = [carried, ids[index + 1]]
    const [a, b] = pair.map(measure.valueOf)
    if (!(a > 0 && b > 0)) {
      throw new Error(`${date}: round ${index + 1}: a run has no ${by}`)
    }
    const gap = gapOf(a, b)
    if (!inBand(gap, GAPS[index])) {
      throw new Error(
        `${date}: round ${index + 1}: ${pair.join(' and ')} are ` +
          `${(gap * 100).toFixed(1)}% apart in ${by}; it must be ` +
          `${GAPS[index].min * 100}% to ${GAPS[index].max * 100}%`
      )
    }
    const higherWins = a > b
    const winner = (ask === 'higher') === higherWins ? pair[0] : pair[1]
    carried = winner
    return { by, ask, measure, pair, winner }
  })
  return {
    description: {
      type: 'higherLower',
      rounds: ROUNDS,
      first: shownRound(rounds[0], 0),
      subtitle: 'Higher or lower: pick the right run three times'
    },
    rounds
  }
}

/** A round as the player sees it before picking: no values. */
const shownRound = (round, index) => ({
  number: index + 1,
  by: round.by,
  ask: round.ask,
  question: round.measure[round.ask],
  gap: GAPS[index].target,
  runs: round.pair.map(publicRun)
})

/**
 * guesses: the run picked in each round, oldest first. A pick that is not
 * one of that round's two runs ends the list there. The rounds picked so
 * far come back with both values; `next` is the round to pick now.
 */
const check = (game, guesses) => {
  const picks = Array.isArray(guesses) ? guesses : []
  const results = []
  for (const round of game.rounds) {
    const picked = picks[results.length]
    if (!round.pair.includes(picked)) break
    const index = results.length
    results.push({
      ...shownRound(round, index),
      runs: round.pair.map((id) => ({
        ...publicRun(id),
        value: round.measure.valueOf(id)
      })),
      unit: round.measure.unit,
      picked,
      winner: round.winner,
      right: picked === round.winner
    })
  }
  const done = results.length === game.rounds.length
  return {
    results,
    next: done ? null : shownRound(game.rounds[results.length], results.length),
    right: results.filter((result) => result.right).length,
    total: game.rounds.length,
    done
  }
}

const score = (game, state) =>
  state.done
    ? {
        rankPrimary: 0 - state.right,
        result: { found: state.right, total: state.total }
      }
    : null

module.exports = { prepare, check, score, MEASURES, GAPS, gapOf, inBand }
