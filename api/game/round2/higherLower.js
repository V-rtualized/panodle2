/**
 * { "type": "higherLower", "runs": [4 run ids],
 *   "rounds": [{ "by": measure, "ask": "higher" | "lower" } x 3] }
 * measure: "length" | "drop" | "steepness" | "top" | "bottom" | "year".
 * Three rounds. Each shows two runs and asks which is higher (or lower) in
 * that round's measure. Round 1 is runs[0] against runs[1]. The right run
 * of each round goes on to the next one, against the next new run, even
 * when the player picked wrong. Each round uses a different measure.
 * The two runs of a round are about 20%, then 10%, then 5% apart (the
 * bigger value over the smaller one; see GAPS), so it gets harder. "year"
 * (the year a run opened) is counted in years, not percent: about 20
 * years apart in round 1 or about 10 in round 2; it may not be round 3.
 * No run of the Taynton Bowl zone is used. The schedule is checked
 * against all of this when the server starts.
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
  },
  // Higher is newer. Counted in years apart (YEAR_GAPS), not percent.
  year: {
    valueOf: (id) => runById.get(id).year,
    unit: 'year',
    higher: 'Which run opened more recently?',
    lower: 'Which run opened first?',
    byYears: true
  }
}

// Runs of this zone are never used.
const LEFT_OUT_ZONES = new Set(['Taynton Bowl'])
const isUsable = (id) => !LEFT_OUT_ZONES.has(runById.get(id).zone)

// Each round's target gap, and how far from it a pair may be. 0.2 means
// the bigger value is 20% more than the smaller one.
const GAPS = [
  { target: 0.2, min: 0.16, max: 0.24 },
  { target: 0.1, min: 0.08, max: 0.12 },
  { target: 0.05, min: 0.04, max: 0.06 }
]
// "year": how many years apart, in rounds 1 and 2 only (null: not allowed).
const YEAR_GAPS = [
  { target: 20, min: 16, max: 24 },
  { target: 10, min: 8, max: 12 },
  null
]
const ROUNDS = GAPS.length
const ASKS = ['higher', 'lower']

/** How far apart two values are: the bigger over the smaller, minus 1. */
const gapOf = (a, b) => Math.max(a, b) / Math.min(a, b) - 1

const inBand = (gap, band) =>
  Boolean(band) && gap >= band.min && gap <= band.max

/** A round's allowed gap for a measure (null: the measure may not be used). */
const bandFor = (measure, index) =>
  measure.byYears ? YEAR_GAPS[index] : GAPS[index]

/** How far apart two runs are in a measure, as its band counts it. */
const gapIn = (measure, a, b) =>
  measure.byYears ? Math.abs(a - b) : gapOf(a, b)

const gapText = (measure, index) =>
  measure.byYears
    ? `about ${YEAR_GAPS[index].target} years apart`
    : `about ${Math.round(GAPS[index].target * 100)}% apart`

const prepare = (date, game) => {
  const ids = game.runs
  if (!Array.isArray(ids) || ids.length !== ROUNDS + 1) {
    throw new Error(`${date}: "runs" must list ${ROUNDS + 1} run ids`)
  }
  checkRunIds(date, ids)
  if (new Set(ids).size !== ids.length) {
    throw new Error(`${date}: a run is listed twice`)
  }
  const leftOut = ids.find((id) => !isUsable(id))
  if (leftOut) {
    throw new Error(`${date}: "${leftOut}" is in a zone this game leaves out`)
  }
  if (!Array.isArray(game.rounds) || game.rounds.length !== ROUNDS) {
    throw new Error(`${date}: "rounds" must list ${ROUNDS} rounds`)
  }
  // Where each measure may go is checked before any gap.
  game.rounds.forEach((round, index) => {
    const measure = MEASURES[round?.by]
    if (measure && !bandFor(measure, index)) {
      throw new Error(`${date}: "${round.by}" may only be round 1 or 2`)
    }
  })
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
    const band = bandFor(measure, index)
    const gap = gapIn(measure, a, b)
    if (!inBand(gap, band)) {
      const shown = (value) =>
        measure.byYears ? `${value} years` : `${(value * 100).toFixed(1)}%`
      throw new Error(
        `${date}: round ${index + 1}: ${pair.join(' and ')} are ` +
          `${shown(gap)} apart in ${by}; it must be ` +
          `${shown(band.min)} to ${shown(band.max)}`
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
  gapText: gapText(round.measure, index),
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

module.exports = {
  prepare,
  check,
  score,
  MEASURES,
  GAPS,
  bandFor,
  gapIn,
  inBand,
  isUsable
}
