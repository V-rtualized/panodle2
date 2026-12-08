/** Today's date (YYYY-MM-DD) in Mountain Time, where the daily resets. */
const getMountainDate = () =>
  new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Denver',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).format(new Date())

/**
 * The season's last day. Panodle closes after it, until next December:
 * later dates have no puzzle. Keep src/constants/gameConfig.js the same.
 */
const LAST_GAME_DATE = '2026-12-31'

/**
 * True when a date's puzzle is out: today or earlier in Mountain Time, and
 * not after the season's last day. A future puzzle would give its answers
 * away early. For testing only, ALLOW_FUTURE_DATES=true opens future dates
 * too (still not after the last day).
 */
const isOutYet = (date, today = getMountainDate()) =>
  date <= LAST_GAME_DATE &&
  (date <= today || process.env.ALLOW_FUTURE_DATES === 'true')

module.exports = { getMountainDate, isOutYet, LAST_GAME_DATE }
