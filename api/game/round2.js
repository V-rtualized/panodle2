/**
 * Round 2: the custom game for a date, from api/data/round2-schedule.json.
 *
 * Schedule format: { "games": { "YYYY-MM-DD": game } }, where game is one of
 *   { "type": "trail", "from": run id, "to": run id }
 *       Name runs, in any order, until they make a downhill trail from the
 *       first run to the second. Every name counts as a guess.
 *   { "type": "nameAll", <one rule>, "seconds": time limit }
 *       Name as many matching runs as possible before the time runs out.
 *       The rule is one of: "zone": zone name, "nameContains": text,
 *       "difficulty": difficulty, "terrain": terrain.
 * Every game may add "leaderboard": false (the default is true), and
 * "suggestions": false to show no list of run names while typing (the
 * default is true; Enter still fills a close match).
 * A date with no game has no round 2.
 *
 * The whole schedule is checked when the server starts, so a typing error
 * stops the start instead of breaking one day.
 */
const { runs: osmRuns } = require('../data/osm-runs.json')
const schedule = require('../data/round2-schedule.json')
const { buildRunGraph } = require('./runGraph')
const { loadRunShapes, meetingHeights } = require('./linkHeights')
const { findTrail } = require('./trailRoute')

const runById = new Map(osmRuns.map((run) => [run.id, run]))
const shapes = loadRunShapes(osmRuns)
const graph = buildRunGraph(shapes, meetingHeights)

const formatSeconds = (seconds) =>
  `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`

const publicRun = (id) => {
  const run = runById.get(id)
  return { id: run.id, name: run.name, difficulty: run.difficulty }
}

const prepareTrail = (date, game) => {
  ;[game.from, game.to].forEach((id) => {
    if (!runById.has(id)) throw new Error(`${date}: unknown run id "${id}"`)
  })
  const bestTrail = findTrail(graph, shapes.topOf, game.from, game.to)
  if (!bestTrail) {
    throw new Error(
      `${date}: no downhill trail from ${game.from} to ${game.to}`
    )
  }
  if (bestTrail.length === 2) {
    throw new Error(`${date}: ${game.from} leads straight to ${game.to}`)
  }
  const from = publicRun(game.from)
  const to = publicRun(game.to)
  return {
    description: {
      type: 'trail',
      from,
      to,
      subtitle: `Ski from ${from.name} to ${to.name}`
    },
    bestTrail
  }
}

// The rules a "name all" game can use, and how each reads to a player.
const NAME_ALL_RULES = {
  zone: {
    matches: (run, zone) => run.zone === zone,
    describe: (zone) => `in ${zone}`
  },
  nameContains: {
    matches: (run, text) => run.name.toLowerCase().includes(text.toLowerCase()),
    describe: (text) => `with "${text}" in the name`
  },
  difficulty: {
    matches: (run, difficulty) => run.difficulty === difficulty,
    describe: (difficulty) => `that are ${difficulty}`
  },
  terrain: {
    matches: (run, terrain) => run.terrain === terrain,
    describe: (terrain) => `with ${terrain} terrain`
  }
}

const prepareNameAll = (date, game) => {
  const ruleKeys = Object.keys(NAME_ALL_RULES).filter((key) => key in game)
  if (ruleKeys.length !== 1) {
    throw new Error(
      `${date}: give exactly one of ${Object.keys(NAME_ALL_RULES).join(', ')}`
    )
  }
  const [ruleKey] = ruleKeys
  const value = game[ruleKey]
  if (typeof value !== 'string' || value.trim() === '') {
    throw new Error(`${date}: "${ruleKey}" must be some text`)
  }
  const rule = NAME_ALL_RULES[ruleKey]
  const answers = osmRuns.filter((run) => rule.matches(run, value))
  if (answers.length === 0)
    throw new Error(`${date}: no runs match ${ruleKey} "${value}"`)
  if (!Number.isInteger(game.seconds) || game.seconds < 10) {
    throw new Error(`${date}: seconds must be a whole number, 10 or more`)
  }
  return {
    description: {
      type: 'nameAll',
      rule: { [ruleKey]: value },
      seconds: game.seconds,
      total: answers.length,
      subtitle: `Name all the runs ${rule.describe(value)} in ${formatSeconds(game.seconds)}`
    },
    answerIds: new Set(answers.map((run) => run.id))
  }
}

const PREPARE = { trail: prepareTrail, nameAll: prepareNameAll }

const prepared = new Map(
  Object.entries(schedule.games).map(([date, game]) => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new Error(`Bad date "${date}"`)
    const prepare = PREPARE[game.type]
    if (!prepare) throw new Error(`${date}: unknown game type "${game.type}"`)
    const result = prepare(date, game)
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

/** Unique, known run ids, in the order given. */
const cleanGuesses = (guessIds) => [
  ...new Set((guessIds ?? []).filter((id) => runById.has(id)))
]

/**
 * The state after these guesses (oldest first). `finished` asks for the
 * answers too; the client sends it when the round ends.
 */
const checkRound2 = (date, guessIds, finished = false) => {
  const game = prepared.get(date)
  if (!game) return null
  const guesses = cleanGuesses(guessIds)
  if (game.description.type === 'trail') {
    const { from, to } = game.description
    const named = guesses.filter((id) => id !== from.id && id !== to.id)
    const guessed = new Set(named)
    const yourTrail = findTrail(graph, shapes.topOf, from.id, to.id, (id) =>
      guessed.has(id)
    )
    const done = yourTrail !== null
    return {
      guessCount: named.length,
      done,
      trail: done ? yourTrail.map(publicRun) : undefined,
      bestTrail: done ? game.bestTrail.map(publicRun) : undefined,
      par: done ? game.bestTrail.length - 2 : undefined
    }
  }
  const found = guesses.filter((id) => game.answerIds.has(id))
  const done = found.length === game.answerIds.size
  return {
    found,
    done,
    score: found.length,
    answers: done || finished ? [...game.answerIds].map(publicRun) : undefined
  }
}

module.exports = { round2ForDate, checkRound2, cleanGuesses }
