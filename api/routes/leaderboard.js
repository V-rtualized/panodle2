const crypto = require('crypto')
const express = require('express')
const pool = require('../db/pool')
const { isValidDate, runListForDate } = require('../runLists')
const { round2ForDate } = require('../game/round2')
const { scoreRound, cleanSeconds } = require('../game/scoring')
const { getMountainDate, isOutYet } = require('../utils/mountainDate')

const router = express.Router()

const NAME_PATTERN = /^[\p{L}\p{N} _.'-]{2,20}$/u
const TOKEN_PATTERN = /^[A-Za-z0-9-]{20,100}$/
const BOARD_SIZE = 100

const playerIdOf = (token) =>
  crypto.createHash('sha256').update(token).digest('hex')

const tokenFrom = (req) => {
  const token = req.get('X-Player-Token') ?? ''
  return TOKEN_PATTERN.test(token) ? token : null
}

const fail = (res, status, error) =>
  res.status(status).json({ success: false, error })

/** Database errors answer 503, so the game still works without a board. */
const withDatabase = (handler) => async (req, res) => {
  try {
    await handler(req, res)
  } catch (error) {
    console.error(`Error in ${req.method} ${req.originalUrl}:`, error)
    fail(res, 503, 'The leaderboard is not available')
  }
}

/** A board exists for every mountain-game day's round 1, and for round 2 unless the schedule turns it off. */
const hasBoard = (date, round) => {
  if (runListForDate(date).layout !== 'mountain') return false
  if (round === 1) return true
  return round2ForDate(date)?.leaderboard === true
}

/**
 * PUT /api/leaderboard/player
 * Header X-Player-Token (a secret the browser made). Body: { name }.
 * Joins the leaderboard or changes the name. 409 when another player has
 * the name.
 */
router.put(
  '/player',
  withDatabase(async (req, res) => {
    const token = tokenFrom(req)
    const name = String(req.body.name ?? '')
      .trim()
      .replace(/\s+/g, ' ')
    if (!token) return fail(res, 400, 'Missing player token')
    if (!NAME_PATTERN.test(name)) {
      return fail(res, 400, "Use 2 to 20 letters, numbers, spaces, or . _ ' -")
    }
    const id = playerIdOf(token)
    try {
      await pool.query(
        `INSERT INTO players (id, name) VALUES ($1, $2)
         ON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name`,
        [id, name]
      )
    } catch (error) {
      if (error.code === '23505') return fail(res, 409, 'That name is taken')
      throw error
    }
    res.json({ success: true, name })
  })
)

/**
 * GET /api/leaderboard?date=&round=1|2[&hideBabies=1]
 * The best BOARD_SIZE results. With X-Player-Token, also the player's own
 * entry (`you`), even when it is lower on the board. hideBabies leaves out
 * baby mode results, and the ranks count only the others.
 */
router.get(
  '/',
  withDatabase(async (req, res) => {
    const date = req.query.date || getMountainDate()
    const round = Number(req.query.round)
    if (!isValidDate(date) || ![1, 2].includes(round)) {
      return fail(res, 400, 'Need a date and round 1 or 2')
    }
    if (!isOutYet(date) || !hasBoard(date, round)) {
      return res.json({ success: true, board: null })
    }
    const token = tokenFrom(req)
    const hideBabies = req.query.hideBabies === '1'
    const { rows } = await pool.query(
      `SELECT rank, name, result, seconds, baby, player_id FROM (
         SELECT RANK() OVER (ORDER BY rank_primary, rank_seconds) AS rank,
                p.name, e.result, e.rank_seconds AS seconds, e.baby,
                e.player_id
         FROM leaderboard_entries e JOIN players p ON p.id = e.player_id
         WHERE e.game_date = $1 AND e.round = $2 AND NOT (e.baby AND $5)
       ) ranked
       WHERE rank <= $3 OR player_id = $4
       ORDER BY rank, name`,
      [date, round, BOARD_SIZE, token ? playerIdOf(token) : '', hideBabies]
    )
    const you = token ? playerIdOf(token) : null
    const entries = rows.map((row) => ({
      rank: Number(row.rank),
      name: row.name,
      result: row.result,
      seconds: row.seconds,
      baby: row.baby,
      isYou: row.player_id === you
    }))
    res.json({
      success: true,
      board: {
        isOpen: date === getMountainDate(),
        entries: entries.filter((entry) => entry.rank <= BOARD_SIZE),
        you: entries.find((entry) => entry.isYou) ?? null
      }
    })
  })
)

/**
 * POST /api/leaderboard
 * Header X-Player-Token. Body: { date, round, guesses: run ids oldest
 * first (for a groups game, tries of four run ids), seconds, baby }. Takes results only on the board's own day, and one
 * result per player and round.
 */
router.post(
  '/',
  withDatabase(async (req, res) => {
    const token = tokenFrom(req)
    const { date, guesses, seconds, baby } = req.body
    const round = Number(req.body.round)
    if (!token) return fail(res, 400, 'Missing player token')
    if (
      !isValidDate(date) ||
      ![1, 2].includes(round) ||
      !Array.isArray(guesses)
    ) {
      return fail(res, 400, 'Need a date, round 1 or 2, and guesses')
    }
    if (!hasBoard(date, round))
      return fail(res, 404, 'No leaderboard for this game')
    if (date !== getMountainDate())
      return fail(res, 403, 'This leaderboard is closed')
    const score = await scoreRound(date, round, guesses)
    if (!score) return fail(res, 400, 'These guesses do not finish the round')
    const result = await pool.query(
      `INSERT INTO leaderboard_entries
         (game_date, round, player_id, rank_primary, rank_seconds, result, baby)
       SELECT $1, $2, id, $4, $5, $6, $7 FROM players WHERE id = $3
       ON CONFLICT DO NOTHING`,
      [
        date,
        round,
        playerIdOf(token),
        score.rankPrimary,
        cleanSeconds(seconds),
        score.result,
        baby === true
      ]
    )
    if (result.rowCount === 0) {
      const known = await pool.query('SELECT 1 FROM players WHERE id = $1', [
        playerIdOf(token)
      ])
      if (known.rowCount === 0)
        return fail(res, 404, 'Join the leaderboard first')
    }
    res.json({ success: true, result: score.result })
  })
)

module.exports = router
