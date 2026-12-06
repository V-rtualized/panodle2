const pool = require('../db/pool')
const { compactDate } = require('./dailySeed')
const { compareRuns } = require('./compare')

// Seeds changed on 2025-12-08 to give a new run order. This matches the
// live site, so past daily answers stay as players saw them.
const SEED_FORMAT_CHANGE = '2025-12-07'

const seedFor = (date) =>
  date <= SEED_FORMAT_CHANGE ? compactDate(date) : `v2-${compactDate(date)}`

// The original list's runs have no separate id: the name is the id.
const toRun = (row) => ({
  id: row.name,
  name: row.name,
  lift: row.lift,
  zone: row.zone,
  difficulty: row.difficulty,
  category: row.features || [],
  length: row.length,
  starting_elevation: row.starting_elevation,
  ending_elevation: row.ending_elevation
})

/** The original hand-made run list, stored in Postgres. */
const classicRunList = {
  layout: 'classic',
  categoryLabel: 'Features',
  notice: null,
  compare: compareRuns,

  all: async () => {
    const result = await pool.query('SELECT * FROM runs ORDER BY name ASC')
    return result.rows.map(toRun)
  },

  findById: async (id) => {
    const result = await pool.query('SELECT * FROM runs WHERE name = $1', [id])
    return result.rows[0] ? toRun(result.rows[0]) : null
  },

  findByName: async (name) => {
    const result = await pool.query(
      'SELECT * FROM runs WHERE lower(name) = lower($1)',
      [name]
    )
    return result.rows.map(toRun)
  },

  search: async (query, limit) => {
    const result = await pool.query(
      'SELECT * FROM runs WHERE name ILIKE $1 ORDER BY name ASC LIMIT $2',
      [`%${query}%`, limit]
    )
    return result.rows.map(toRun)
  },

  daily: async (date) => {
    const result = await pool.query(
      'SELECT * FROM runs ORDER BY md5(name || $1) LIMIT 1',
      [seedFor(date)]
    )
    return result.rows[0] ? toRun(result.rows[0]) : null
  }
}

module.exports = classicRunList
