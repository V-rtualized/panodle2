/**
 * Turns a finished round into a leaderboard result. The server works the
 * result out again from the guesses; it does not trust a score from the
 * browser. Time is the browser's own count, limited to one day.
 *
 * Returns null when the guesses do not make a finished round, else
 *   { rankPrimary, result }  (lower rankPrimary is better)
 */
const { runListForDate } = require('../runLists')
const { cleanGuesses, scoreRound2 } = require('./round2')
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

/**
 * The day's round 1 run, for a player who has lost: MAX_GUESSES different
 * runs, none of them the answer. null for anything else, so the answer
 * never shows before the round is over.
 */
const round1AnswerAfterLoss = async (date, guessIds) => {
  const scored = await scoreRound1(date, guessIds)
  if (!scored || scored.result.won) return null
  return runListForDate(date).daily(date)
}

const scoreRound = (date, round, guessIds) =>
  round === 1 ? scoreRound1(date, guessIds) : scoreRound2(date, guessIds)

const ONE_DAY_SECONDS = 86400
const cleanSeconds = (seconds) =>
  Math.min(ONE_DAY_SECONDS, Math.max(0, Math.round(Number(seconds) || 0)))

module.exports = { scoreRound, round1AnswerAfterLoss, cleanSeconds }
