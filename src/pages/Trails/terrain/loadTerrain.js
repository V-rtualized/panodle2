const TERRAIN_URL = '/terrain/panorama'

/**
 * Fetch the Panorama heightmap, its metadata, the mountain mask, and the
 * runs and lifts. Returns elevations in metres and the mask (1 = part of the
 * mountain, 0 = cut off), both row-major with the north row first.
 * zones is the zone grid (0 = no zone, n = metadata.zones.zones[n - 1]),
 * or null when the data has no zones.
 */
const loadZones = async (metadata, cellCount) => {
  const response = await fetch(`/terrain/${metadata.zones.file}`)
  if (!response.ok) throw new Error('Failed to load terrain zones')
  const zones = new Uint8Array(await response.arrayBuffer())
  if (zones.length !== cellCount) {
    throw new Error('Terrain zones do not match the grid')
  }
  return zones
}

export const loadTerrain = async () => {
  const responses = await Promise.all([
    fetch(`${TERRAIN_URL}.json`),
    fetch(`${TERRAIN_URL}.bin`),
    fetch(`${TERRAIN_URL}-mask.bin`),
    fetch(`${TERRAIN_URL}-trails.json`)
  ])
  if (responses.some((response) => !response.ok)) {
    throw new Error('Failed to load terrain data')
  }
  const [metadataResponse, gridResponse, maskResponse, trailsResponse] =
    responses

  const metadata = await metadataResponse.json()
  const encoded = new Uint16Array(await gridResponse.arrayBuffer())
  if (encoded.length !== metadata.columns * metadata.rows) {
    throw new Error('Terrain grid does not match its metadata')
  }

  const mask = new Uint8Array(await maskResponse.arrayBuffer())
  if (mask.length !== encoded.length) {
    throw new Error('Terrain mask does not match the grid')
  }

  const elevations = Float32Array.from(
    encoded,
    (value) => value / metadata.unitsPerMetre
  )
  const trails = await trailsResponse.json()
  const zones = metadata.zones ? await loadZones(metadata, mask.length) : null
  return { metadata, elevations, mask, trails, zones }
}
