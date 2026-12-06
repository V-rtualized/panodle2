const classicRunList = require('./classicRunList')
const osmRunList = require('./osmRunList')

/**
 * Two run lists, chosen by puzzle date:
 *   - before OSM_RUN_LIST_START: the original list (Postgres, "Features")
 *   - from OSM_RUN_LIST_START on: the OpenStreetMap list ("Terrain")
 * Past dailies keep their answers because the original list never changes.
 * The OSM_RUN_LIST_START environment variable overrides the date (for tests).
 *
 * Each list has:
 *   layout         'classic' (original page) or 'mountain' (3D map game)
 *   compare(guessed, answer) -> hint statuses for that layout
 *   categoryLabel, notice (text for players, or null)
 * Run shapes: classic { id, name, lift, zone, difficulty, category: string[],
 *   length, starting_elevation, ending_elevation }; mountain { id, name, lift,
 *   zone, difficulty, terrain, length, max_slope, osmIds }.
 */
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/

const OSM_RUN_LIST_START = '2026-12-06'

const osmStartDate = () => process.env.OSM_RUN_LIST_START || OSM_RUN_LIST_START

const isValidDate = (date) => DATE_PATTERN.test(date)

const runListForDate = (date) =>
  date >= osmStartDate() ? osmRunList : classicRunList

module.exports = { runListForDate, isValidDate }
