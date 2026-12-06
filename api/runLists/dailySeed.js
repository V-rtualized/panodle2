const crypto = require('crypto')

const compactDate = (date) => date.split('-').join('')

/**
 * Pick the daily run: order the runs by md5(key + seed) and take the first.
 * Same result as Postgres `ORDER BY md5(name || seed) LIMIT 1`.
 */
const pickDaily = (runs, keyOf, seed) =>
  runs
    .map((run) => ({
      run,
      rank: crypto
        .createHash('md5')
        .update(keyOf(run) + seed)
        .digest('hex')
    }))
    .sort((a, b) => (a.rank < b.rank ? -1 : a.rank > b.rank ? 1 : 0))[0]?.run

module.exports = { compactDate, pickDaily }
