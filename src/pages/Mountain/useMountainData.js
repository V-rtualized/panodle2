import { useEffect, useState } from 'react'
import { api } from '../../services/api'
import { loadTerrain } from '../Trails/terrain/loadTerrain'

// The terrain files never change while the page is open, so load them once.
let terrainPromise = null
const loadTerrainOnce = () => {
  terrainPromise = terrainPromise ?? loadTerrain()
  terrainPromise.catch(() => {
    terrainPromise = null
  })
  return terrainPromise
}

/**
 * The 3D terrain, the day's run list and its round 2 game (null when the
 * day has none). gameRuns is the run list in the
 * shape the map needs ({key, name, difficulty, osmIds}).
 */
export const useMountainData = (date) => {
  const [data, setData] = useState(null)
  const [error, setError] = useState(null)

  useEffect(() => {
    let cancelled = false
    setData(null)
    Promise.all([loadTerrainOnce(), api.getAllRuns(date), api.getRound2(date)])
      .then(([terrain, response, round2Response]) => {
        if (cancelled) return
        const runs = response.data
        setData({
          terrain,
          runs,
          round2: round2Response.game,
          gameRuns: runs.map((run) => ({
            key: `run:${run.id}`,
            name: run.name,
            difficulty: run.difficulty,
            osmIds: run.osmIds
          }))
        })
      })
      .catch((err) => !cancelled && setError(err.message))
    return () => {
      cancelled = true
    }
  }, [date])

  return { data, error }
}
