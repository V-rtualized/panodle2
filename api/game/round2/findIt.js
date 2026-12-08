/**
 * { "type": "findIt", "runs": [run ids] }
 * The game names the runs one at a time; the player selects the run on the
 * map where they think it is. The map shows no run names. A guess is the
 * selected run's id. Score: the average gap in metres between each
 * selected run and the right one (0 only when right; see averageGap in
 * mountain.js), added up. Lower is better.
 */
const { runById, publicRun, checkRunIds, averageGap } = require('./mountain')

const prepare = (date, game) => {
  if (!Array.isArray(game.runs) || game.runs.length === 0) {
    throw new Error(`${date}: "runs" must list one or more run ids`)
  }
  checkRunIds(date, game.runs)
  if (new Set(game.runs).size !== game.runs.length) {
    throw new Error(`${date}: a run is listed twice`)
  }
  const count = game.runs.length
  return {
    description: {
      type: 'findIt',
      runs: game.runs.map(publicRun),
      subtitle: `Find ${count} ${count === 1 ? 'run' : 'runs'} on the map`
    }
  }
}

// The same run may be selected for two targets, so guesses are not made
// unique.
const check = (game, guesses) => {
  const { runs } = game.description
  const picked = (Array.isArray(guesses) ? guesses : [])
    .filter((id) => runById.has(id))
    .slice(0, runs.length)
  const results = picked.map((id, index) => ({
    run: runs[index],
    picked: publicRun(id),
    metres: averageGap(id, runs[index].id)
  }))
  return {
    results,
    metres: results.reduce((sum, result) => sum + result.metres, 0),
    done: results.length === runs.length
  }
}

const score = (game, state) =>
  state.done
    ? { rankPrimary: state.metres, result: { metres: state.metres } }
    : null

module.exports = { prepare, check, score }
