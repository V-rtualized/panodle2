/**
 * Creates the leaderboard tables when they are missing. Runs when the
 * server starts, because db/init scripts run only on a new database.
 *
 * players: one row per browser that joined the leaderboard. id is the
 *   SHA-256 of the browser's secret token, so the token is never stored.
 *   Names are unique, without regard to capitals.
 * leaderboard_entries: one result per player, date and round. Lower
 *   rank_primary is better, then lower rank_seconds. baby marks a result
 *   played in baby mode (all runs coloured and named on hover).
 */
const SCHEMA = `
CREATE TABLE IF NOT EXISTS players (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS players_name_unique ON players (lower(name));
CREATE TABLE IF NOT EXISTS leaderboard_entries (
  game_date DATE NOT NULL,
  round SMALLINT NOT NULL,
  player_id TEXT NOT NULL REFERENCES players (id) ON DELETE CASCADE,
  rank_primary INTEGER NOT NULL,
  rank_seconds INTEGER NOT NULL,
  result JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (game_date, round, player_id)
);
ALTER TABLE leaderboard_entries
  ADD COLUMN IF NOT EXISTS baby BOOLEAN NOT NULL DEFAULT false;
CREATE INDEX IF NOT EXISTS leaderboard_entries_board
  ON leaderboard_entries (game_date, round, rank_primary, rank_seconds);
`

const createLeaderboardTables = (pool) => pool.query(SCHEMA)

module.exports = { createLeaderboardTables }
