/**
 * { "type": "nameAll", <one rule>, "exceptZones"?: [zones],
 *   "seconds": time limit (default 300) }
 * Name as many matching runs as possible before the time runs out. The
 * rule is one of: "zone", "nameContains", "difficulty", "terrain" (see
 * runRules.js). Runs in an "exceptZones" zone do not count.
 */
const { readRule } = require('./runRules')
const {
  runs,
  publicRun,
  cleanRunIds,
  formatSeconds,
  readSeconds
} = require('./mountain')

const prepare = (date, game) => {
  const rule = readRule(date, game)
  const exceptZones = game.exceptZones ?? []
  if (!Array.isArray(exceptZones)) {
    throw new Error(`${date}: "exceptZones" must be a list of zones`)
  }
  exceptZones.forEach((zone) => {
    if (!runs.some((run) => run.zone === zone)) {
      throw new Error(`${date}: no runs in "${zone}"`)
    }
  })
  const answers = runs.filter(
    (run) => rule.matches(run) && !exceptZones.includes(run.zone)
  )
  const outside = exceptZones.length
    ? `, outside ${exceptZones.slice(0, -1).join(', ')}${exceptZones.length > 1 ? ' and ' : ''}${exceptZones.at(-1)}`
    : ''
  if (answers.length === 0) {
    throw new Error(`${date}: no runs match ${rule.key} "${rule.value}"`)
  }
  const seconds = readSeconds(date, game)
  return {
    description: {
      type: 'nameAll',
      rule: { [rule.key]: rule.value },
      seconds,
      total: answers.length,
      subtitle: `Name all the runs ${rule.describe}${outside} in ${formatSeconds(seconds)}`
    },
    answerIds: new Set(answers.map((run) => run.id))
  }
}

const check = (game, guesses, finished) => {
  const found = cleanRunIds(guesses).filter((id) => game.answerIds.has(id))
  const done = found.length === game.answerIds.size
  return {
    found,
    done,
    score: found.length,
    answers: done || finished ? [...game.answerIds].map(publicRun) : undefined
  }
}

const score = (game, state) => ({
  rankPrimary: -state.score,
  result: { found: state.score, total: game.description.total }
})

module.exports = { prepare, check, score }
