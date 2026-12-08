/**
 * { "type": "trail", "from": run id, "to": run id }
 * Name runs, in any order, until they make a downhill trail from the first
 * run to the second. Every name counts as a guess. After the win, the
 * best possible trail shows too.
 */
const { findTrail } = require('../trailRoute')
const {
  graph,
  shapes,
  publicRun,
  checkRunIds,
  cleanRunIds
} = require('./mountain')

const prepare = (date, game) => {
  checkRunIds(date, [game.from, game.to])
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

const check = (game, guesses) => {
  const { from, to } = game.description
  const named = cleanRunIds(guesses).filter(
    (id) => id !== from.id && id !== to.id
  )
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

const score = (game, state) =>
  state.done
    ? {
        rankPrimary: state.guessCount,
        result: { guesses: state.guessCount, par: state.par }
      }
    : null

module.exports = { prepare, check, score }
