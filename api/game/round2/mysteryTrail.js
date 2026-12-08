/**
 * { "type": "mysteryTrail", "runs": [run ids, top to bottom],
 *   "seconds": time limit (default 300) }
 * The runs of one downhill trail are lit on the map, without names and
 * without hover. The player names them, in any order, before the time
 * runs out. A found run gets its name and a green mark. Every name counts
 * as a guess, right or wrong.
 * Rank: most runs found, then fewest guesses.
 */
const { isDownhillTrail } = require('../trailRoute')
const {
  graph,
  shapes,
  publicRun,
  checkRunIds,
  cleanRunIds,
  formatSeconds,
  readSeconds
} = require('./mountain')

const prepare = (date, game) => {
  if (!Array.isArray(game.runs) || game.runs.length < 2) {
    throw new Error(`${date}: "runs" must list two or more run ids`)
  }
  checkRunIds(date, game.runs)
  if (!isDownhillTrail(graph, shapes.topOf, game.runs)) {
    throw new Error(`${date}: the runs do not make one downhill trail`)
  }
  const seconds = readSeconds(date, game)
  return {
    description: {
      type: 'mysteryTrail',
      seconds,
      // The browser must know which lines to light. The names stay hidden
      // on the map, but a player who reads the page's data can find them.
      lit: game.runs,
      count: game.runs.length,
      subtitle: `Name the ${game.runs.length} runs of the lit trail in ${formatSeconds(seconds)}`
    },
    trailIds: new Set(game.runs)
  }
}

// finished: the time ran out (or the round was stopped); the trail's
// names then show.
const check = (game, guesses, finished) => {
  const named = cleanRunIds(guesses)
  const found = named.filter((id) => game.trailIds.has(id))
  const done = found.length === game.trailIds.size
  return {
    found,
    guessCount: named.length,
    done,
    trail: done || finished ? game.description.lit.map(publicRun) : undefined
  }
}

// More runs found always ranks higher; there are far fewer than this many
// runs, so guesses only order players who found the same number.
const FOUND_WEIGHT = 1000

const score = (game, state) => ({
  rankPrimary: -state.found.length * FOUND_WEIGHT + state.guessCount,
  result: {
    found: state.found.length,
    runs: game.description.count,
    guesses: state.guessCount
  }
})

module.exports = { prepare, check, score }
