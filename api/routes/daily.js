const express = require('express')
const { runListForDate, isValidDate } = require('../runLists')
const {
  getMountainDate,
  isOutYet,
  LAST_GAME_DATE
} = require('../utils/mountainDate')
const { round1AnswerAfterLoss } = require('../game/scoring')

const router = express.Router()

const badDate = (res) =>
  res.status(400).json({ success: false, error: 'Date must be YYYY-MM-DD' })
const CLOSED_MESSAGE =
  'Panodle is closed for the year. It will be back next December!'
const notOutYet = (res, date) =>
  date > LAST_GAME_DATE
    ? res
        .status(404)
        .json({ success: false, closed: true, error: CLOSED_MESSAGE })
    : res
        .status(404)
        .json({ success: false, error: 'This puzzle is not out yet' })

/**
 * GET /api/daily?date=YYYY-MM-DD
 * The daily puzzle for a date (default: today in Mountain Time).
 * Tells the client the day's layout ('classic' or 'mountain'), the run
 * list's categoryLabel, and any notice about that list (null when there is
 * none).
 */
router.get('/', async (req, res) => {
  const date = req.query.date || getMountainDate()
  if (!isValidDate(date)) return badDate(res)
  if (!isOutYet(date)) return notOutYet(res, date)

  try {
    const runList = runListForDate(date)
    const answer = await runList.daily(date)
    if (!answer) {
      return res
        .status(404)
        .json({ success: false, error: 'No runs available for daily game' })
    }
    res.json({
      success: true,
      date,
      timezone: 'America/Denver (MST/MDT)',
      layout: runList.layout,
      categoryLabel: runList.categoryLabel,
      notice: runList.notice
    })
  } catch (error) {
    console.error('Error fetching daily run:', error)
    res
      .status(500)
      .json({ success: false, error: 'Failed to fetch daily game' })
  }
})

/**
 * POST /api/daily/check
 * Body: { guess: run id, date?: YYYY-MM-DD }
 * A run name is also accepted when only one run has that name. When several
 * runs share the name, answers 409 with the choices.
 */
router.post('/check', async (req, res) => {
  const { guess } = req.body
  const date = req.body.date || getMountainDate()
  if (!guess) {
    return res.status(400).json({ success: false, error: 'Guess is required' })
  }
  if (!isValidDate(date)) return badDate(res)
  if (!isOutYet(date)) return notOutYet(res, date)

  try {
    const runList = runListForDate(date)
    const answer = await runList.daily(date)
    if (!answer) {
      return res
        .status(404)
        .json({ success: false, error: 'Daily game not found' })
    }

    let guessed = await runList.findById(guess)
    if (!guessed) {
      const sameName = await runList.findByName(guess)
      if (sameName.length > 1) {
        return res.status(409).json({
          success: false,
          error: 'Several runs have this name; choose one',
          choices: sameName
        })
      }
      guessed = sameName[0]
    }
    if (!guessed) {
      return res
        .status(404)
        .json({ success: false, error: 'Invalid guess - run not found' })
    }

    const comparison = runList.compare(guessed, answer)
    res.json({
      success: true,
      correct: comparison.correct,
      guess: guessed,
      comparison,
      answer: comparison.correct ? answer.name : undefined
    })
  } catch (error) {
    console.error('Error checking guess:', error)
    res.status(500).json({ success: false, error: 'Failed to check guess' })
  }
})

/**
 * POST /api/daily/answer
 * Body: { guesses: run ids, date?: YYYY-MM-DD }
 * The day's run, once the guesses make a lost round (every guess used, none
 * right). Answers 403 before then.
 */
router.post('/answer', async (req, res) => {
  const body = req.body ?? {}
  const date = body.date || getMountainDate()
  if (!isValidDate(date)) return badDate(res)
  if (!isOutYet(date)) return notOutYet(res, date)

  try {
    const answer = await round1AnswerAfterLoss(date, body.guesses)
    if (!answer) {
      return res.status(403).json({
        success: false,
        error: 'The answer shows once every guess is used'
      })
    }
    res.json({ success: true, answer })
  } catch (error) {
    console.error('Error fetching the answer:', error)
    res
      .status(500)
      .json({ success: false, error: 'Failed to fetch the answer' })
  }
})

module.exports = router
