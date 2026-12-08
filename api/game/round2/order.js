/**
 * { "type": "order", "runs": [run ids], "by": measure or [measure, measure] }
 * measure: "length" | "steepness" | "top" | "drop" | "year".
 * Put the runs in order, biggest first ("year": oldest first). With two
 * measures the game has two parts: the same runs, sorted one way, then the
 * other. One try per part. Runs with the same value may go in either
 * order. Score: how many runs are in the right place, over all parts.
 */
const {
  runById,
  shapes,
  publicRun,
  checkRunIds,
  cleanRunIds
} = require('./mountain')

const MEASURES = {
  length: {
    valueOf: (id) => runById.get(id).length,
    unit: 'm',
    label: 'longest first'
  },
  steepness: {
    valueOf: (id) => runById.get(id).max_slope,
    unit: '°',
    label: 'steepest first'
  },
  top: {
    valueOf: (id) => Math.round(shapes.topOf(id)),
    unit: 'm',
    label: 'highest top first'
  },
  drop: {
    valueOf: (id) => Math.round(shapes.topOf(id) - shapes.bottomOf(id)),
    unit: 'm',
    label: 'most vertical drop first'
  },
  // The year the run opened. Oldest first, so the value is the year
  // turned negative; `shown` gives the plain year (no "1,978").
  year: {
    valueOf: (id) => -runById.get(id).year,
    shown: (id) => String(runById.get(id).year),
    unit: '',
    label: 'oldest first'
  }
}

const prepare = (date, game) => {
  const byList = Array.isArray(game.by) ? game.by : [game.by]
  if (byList.length < 1 || byList.length > 2) {
    throw new Error(`${date}: "by" must be one measure or a list of two`)
  }
  if (new Set(byList).size !== byList.length) {
    throw new Error(`${date}: the two parts must use different measures`)
  }
  if (!Array.isArray(game.runs) || game.runs.length < 3) {
    throw new Error(`${date}: "runs" must list three or more run ids`)
  }
  checkRunIds(date, game.runs)
  const parts = byList.map((by) => {
    const measure = MEASURES[by]
    if (!measure) {
      throw new Error(
        `${date}: "by" must be one of ${Object.keys(MEASURES).join(', ')}`
      )
    }
    if (by === 'year') {
      const unknown = game.runs.find((id) => runById.get(id).year == null)
      if (unknown) throw new Error(`${date}: "${unknown}" has no year`)
    }
    const answer = [...game.runs].sort(
      (a, b) => measure.valueOf(b) - measure.valueOf(a)
    )
    return { by, measure, answer }
  })
  // Shown in name order, so the list does not give the answer away.
  const shown = [...game.runs]
    .map(publicRun)
    .sort((a, b) => a.name.localeCompare(b.name))
  return {
    description: {
      type: 'order',
      runs: shown,
      parts: parts.map(({ by, measure }) => ({
        by,
        label: measure.label,
        unit: measure.unit
      })),
      // With two parts, each part's heading gives its own sort, and part
      // 2's sort shows only once part 1 is done.
      subtitle:
        parts.length === 1
          ? `Put these runs in order: ${parts[0].measure.label}`
          : 'Put these runs in order'
    },
    parts,
    runCount: game.runs.length
  }
}

/** One part's result for the player's order, or null when it is not one. */
const checkPart = (part, value) => {
  const order = cleanRunIds(value)
  const asked = new Set(part.answer)
  const isWhole =
    order.length === part.answer.length && order.every((id) => asked.has(id))
  if (!isWhole) return null
  // A run is right where the answer has a run of the same value, so runs
  // that tie may go in either order.
  const { valueOf } = part.measure
  const placed = order.map((id, index) => ({
    run: publicRun(id),
    right: valueOf(part.answer[index]) === valueOf(id)
  }))
  return {
    placed,
    score: placed.filter((entry) => entry.right).length,
    answer: part.answer.map((id) => ({
      run: publicRun(id),
      value: (part.measure.shown ?? part.measure.valueOf)(id)
    }))
  }
}

/**
 * guesses: the player's order for each part, in part order; each is all
 * the runs, once. The parts done so far come back with their answers.
 */
const check = (game, guesses) => {
  const tries = Array.isArray(guesses) ? guesses : []
  const results = []
  for (const part of game.parts) {
    const result = checkPart(part, tries[results.length])
    if (!result) break
    results.push(result)
  }
  const done = results.length === game.parts.length
  return {
    done,
    parts: results,
    score: results.reduce((sum, result) => sum + result.score, 0),
    total: game.runCount * game.parts.length
  }
}

const score = (game, state) =>
  state.done
    ? {
        rankPrimary: -state.score,
        result: { found: state.score, total: state.total }
      }
    : null

module.exports = { prepare, check, score }
