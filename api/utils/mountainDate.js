/** Today's date (YYYY-MM-DD) in Mountain Time, where the daily resets. */
const getMountainDate = () =>
  new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Denver',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).format(new Date())

/**
 * True when a date's puzzle is out: today or earlier in Mountain Time.
 * A future puzzle would give its answers away early. For testing only,
 * ALLOW_FUTURE_DATES=true opens future dates too.
 */
const isOutYet = (date, today = getMountainDate()) =>
  date <= today || process.env.ALLOW_FUTURE_DATES === 'true'

module.exports = { getMountainDate, isOutYet }
