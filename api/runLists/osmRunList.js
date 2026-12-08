const { compactDate, pickDaily } = require('./dailySeed')
const { compareMountainRuns } = require('./compare')
const { runs: osmRuns } = require('../data/osm-runs.json')

const toRun = (run) => ({
  id: run.id,
  name: run.name,
  lift: run.lift,
  zone: run.zone,
  difficulty: run.difficulty,
  terrain: run.terrain,
  length: run.length,
  max_slope: run.max_slope,
  starting_elevation: run.starting_elevation,
  // The year the run opened, or null when it is not known.
  year: run.year,
  // OpenStreetMap ways of the run, to draw it on the 3D map.
  osmIds: run.osmIds
})

const runs = osmRuns.map(toRun)
const byId = new Map(runs.map((run) => [run.id, run]))
const byName = (name) =>
  runs.filter((run) => run.name.toLowerCase() === name.toLowerCase())

/**
 * The run list built from OpenStreetMap by scripts/runs/build_runs.py.
 * Small and fixed, so it is kept in memory, not in Postgres.
 * Its days use the mountain game (3D map, Terrain and Max Slope hints).
 */
const osmRunList = {
  layout: 'mountain',
  categoryLabel: 'Terrain',
  compare: compareMountainRuns,
  // Runs left out by build_runs.py (see "excluded" in run_decisions.json).
  notice: 'Some runs are not in the game because their map data is missing.',

  all: async () => runs,

  findById: async (id) => byId.get(id) ?? null,

  findByName: async (name) => byName(name),

  search: async (query, limit) => {
    const needle = query.toLowerCase()
    return runs
      .filter((run) => run.name.toLowerCase().includes(needle))
      .sort((a, b) => a.name.localeCompare(b.name) || a.id.localeCompare(b.id))
      .slice(0, limit)
  },

  daily: async (date) =>
    pickDaily(runs, (run) => run.id, `osm-${compactDate(date)}`) ?? null
}

module.exports = osmRunList
