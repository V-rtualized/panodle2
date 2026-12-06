// Elevation bands (metres) from valley forest up to the alpine snow line.
const ELEVATION_STOPS = [
  { elevation: 1100, color: [0.16, 0.27, 0.2] },
  { elevation: 1700, color: [0.2, 0.33, 0.24] },
  { elevation: 2150, color: [0.42, 0.47, 0.44] },
  { elevation: 2350, color: [0.86, 0.9, 0.95] },
  { elevation: 2700, color: [0.97, 0.98, 1.0] }
]

// Slopes steeper than this (as rise over run) read as bare rock.
const ROCK_SLOPE = 1.1
const ROCK_COLOR = [0.38, 0.38, 0.4]

const mix = (a, b, t) => a.map((value, i) => value + (b[i] - value) * t)

const clamp01 = (value) => Math.min(1, Math.max(0, value))

const colorForElevation = (elevation) => {
  const upperIndex = ELEVATION_STOPS.findIndex(
    (stop) => stop.elevation >= elevation
  )
  if (upperIndex === -1) return ELEVATION_STOPS.at(-1).color
  if (upperIndex === 0) return ELEVATION_STOPS[0].color
  const lower = ELEVATION_STOPS[upperIndex - 1]
  const upper = ELEVATION_STOPS[upperIndex]
  const t = (elevation - lower.elevation) / (upper.elevation - lower.elevation)
  return mix(lower.color, upper.color, t)
}

/** RGB in 0..1 for a point on the mountain. */
export const terrainColor = (elevation, slope) => {
  const rockAmount = clamp01((slope - ROCK_SLOPE * 0.6) / (ROCK_SLOPE * 0.4))
  return mix(colorForElevation(elevation), ROCK_COLOR, rockAmount * 0.7)
}
