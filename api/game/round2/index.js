/**
 * Round 2: the custom game for a date, from api/data/round2-schedule.json.
 * The ROUND2_SCHEDULE_FILE environment variable (a path from the repo
 * root) reads another schedule instead, for tests.
 *
 * Schedule format: { "games": { "YYYY-MM-DD": game } }. Each game has a
 * "type"; each type's file tells its other fields:
 *   trail.js, nameAll.js, findIt.js, mysteryTrail.js, buildTrail.js,
 *   order.js, groups.js, crossword.js, higherLower.js
 * Every game may add "leaderboard": false (the default is true), and
 * "suggestions": false to show no list of run names while typing (the
 * default is true; Enter still fills a close match).
 * A date with no game has no round 2.
 *
 * The whole schedule is checked when the server starts, so a typing error
 * stops the start instead of breaking one day.
 */
const path = require('path')
const { cleanRunIds } = require('./mountain')

const TYPES = {
  trail: require('./trail'),
  nameAll: require('./nameAll'),
  findIt: require('./findIt'),
  mysteryTrail: require('./mysteryTrail'),
  buildTrail: require('./buildTrail'),
  order: require('./order'),
  groups: require('./groups'),
  crossword: require('./crossword'),
  higherLower: require('./higherLower')
}

const ROOT = path.join(__dirname, '..', '..', '..')
const schedule = require(
  process.env.ROUND2_SCHEDULE_FILE
    ? path.join(ROOT, process.env.ROUND2_SCHEDULE_FILE)
    : path.join(ROOT, 'api', 'data', 'round2-schedule.json')
)

const prepared = new Map(
  Object.entries(schedule.games).map(([date, game]) => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new Error(`Bad date "${date}"`)
    const type = TYPES[game.type]
    if (!type) throw new Error(`${date}: unknown game type "${game.type}"`)
    const result = { ...type.prepare(date, game), type }
    ;['leaderboard', 'suggestions'].forEach((option) => {
      if (option in game && typeof game[option] !== 'boolean') {
        throw new Error(`${date}: "${option}" must be true or false`)
      }
      result.description[option] = game[option] !== false
    })
    return [date, result]
  })
)

/** The public description of a date's game, or null for no round 2. */
const round2ForDate = (date) => prepared.get(date)?.description ?? null

/**
 * The state after these guesses (oldest first). `finished` tells the round
 * is over before the game is (time up, stopped, or given up); some types
 * then also give their answers.
 */
const checkRound2 = (date, guesses, finished = false) => {
  const game = prepared.get(date)
  return game ? game.type.check(game, guesses, Boolean(finished)) : null
}

/**
 * A finished round's leaderboard score: { rankPrimary, result } (lower
 * rankPrimary is better), or null when the guesses do not finish it.
 */
const scoreRound2 = (date, guesses) => {
  const game = prepared.get(date)
  if (!game) return null
  return game.type.score(game, game.type.check(game, guesses, true))
}

/**
 * The dates with a round 2 and each game's type, newest first, for the
 * archive. isOut(date) tells which dates may show (no future games).
 */
const listRound2 = (isOut) =>
  [...prepared.entries()]
    .filter(([date]) => isOut(date))
    .sort(([a], [b]) => b.localeCompare(a))
    .map(([date, game]) => ({ date, type: game.description.type }))

module.exports = {
  listRound2,
  round2ForDate,
  checkRound2,
  scoreRound2,
  cleanGuesses: cleanRunIds
}
