const express = require('express')
const { isValidDate } = require('../runLists')
const { listRound2, round2ForDate, checkRound2 } = require('../game/round2')
const { getMountainDate, isOutYet } = require('../utils/mountainDate')

const router = express.Router()

const notOutYet = (res) =>
  res.status(404).json({ success: false, error: 'This puzzle is not out yet' })

/** GET /api/round2/list -> { games: [{ date, type }] }, newest first. */
router.get('/list', (req, res) => {
  res.json({ success: true, games: listRound2((date) => isOutYet(date)) })
})

/** GET /api/round2?date=YYYY-MM-DD -> { game } (null: no round 2 that day) */
router.get('/', (req, res) => {
  const date = req.query.date || getMountainDate()
  if (!isValidDate(date)) {
    return res
      .status(400)
      .json({ success: false, error: 'Date must be YYYY-MM-DD' })
  }
  if (!isOutYet(date)) return notOutYet(res)
  res.json({ success: true, date, game: round2ForDate(date) })
})

/**
 * POST /api/round2/check
 * Body: { date, guesses: run ids (for groups, tries of four run ids),
 *   oldest first, finished?: true }
 * The round's state after those guesses. With finished, a "name all" game also
 * gives its answers.
 */
router.post('/check', (req, res) => {
  const { guesses, finished } = req.body
  const date = req.body.date || getMountainDate()
  if (!isValidDate(date) || !Array.isArray(guesses)) {
    return res
      .status(400)
      .json({ success: false, error: 'Need a date and a guesses list' })
  }
  if (!isOutYet(date)) return notOutYet(res)
  const state = checkRound2(date, guesses, Boolean(finished))
  if (!state) {
    return res
      .status(404)
      .json({ success: false, error: 'No round 2 that day' })
  }
  res.json({ success: true, ...state })
})

module.exports = router
