#!/usr/bin/env node
/**
 * Prints "higher or lower" schedule entries for the dates given, to paste
 * into api/data/round2-schedule.json. Runs used by one date are kept out
 * of the next ones.
 *   node scripts/round2/make-higher-lower.js 2026-12-17 2026-12-21
 */
const { makeHigherLower } = require('../../api/game/round2/makeHigherLower')

const dates = process.argv.slice(2)
if (dates.length === 0) {
  console.error('Give one or more dates, YYYY-MM-DD')
  process.exit(1)
}
const used = []
const games = {}
dates.forEach((date) => {
  const game = makeHigherLower(date, used)
  used.push(...game.runs)
  games[date] = game
})
console.log(JSON.stringify(games, null, 2))
