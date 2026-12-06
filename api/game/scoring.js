/**
 * Turns a finished round into a leaderboard result. The server works the
 * result out again from the guesses; it does not trust a score from the
 * browser. Time is the browser's own count, limited to one day.
 *
 * Returns null when the guesses do not make a finished round, else
 *   { rankPrimary, result }  (lower rankPrimary is better)
 */
const { runListForDate } = require('../runLists')
const { checkRound2, cleanGuesses, round2ForDate } = require('./round2')
const { MAX_GUESSES } = require('./gameRules')

// Losses rank below every win.
const LOSS_RANK = 1000

const scoreRound1 = async (date, guessIds) => {
  const runList = runListForDate(date)
  const answer = await runList.daily(date)
  const guesses = cleanGuesses(guessIds)
  if (guesses.length !== (guessIds ?? []).length) return null
  if (guesses.length === 0 || guesses.length > MAX_GUESSES) return null
  const foundAt = guesses.indexOf(answer.id)
  const won = foundAt !== -1
  if (won && foundAt !== guesses.length - 1) return null
  if (!won && guesses.length !== MAX_GUESSES) return null
  return {
    rankPrimary: won ? guesses.length : LOSS_RANK,
    result: { won, guesses: guesses.length }
  }
}

const scoreRound2 = (date, guessIds) => {
  const game = round2ForDate(date)
  if (!game) return null
  const state = checkRound2(date, guessIds, true)
  if (game.type === 'trail') {
    if (!state.done) return null
    return {
      rankPrimary: state.guessCount,
      result: { guesses: state.guessCount, par: state.par }
    }
  }
  return {
    rankPrimary: -state.score,
    result: { found: state.score, total: game.total }
  }
}

const scoreRound = (date, round, guessIds) =>
  round === 1 ? scoreRound1(date, guessIds) : scoreRound2(date, guessIds)

const ONE_DAY_SECONDS = 86400
const cleanSeconds = (seconds) =>
  Math.min(ONE_DAY_SECONDS, Math.max(0, Math.round(Number(seconds) || 0)))

module.exports = { scoreRound, cleanSeconds }
