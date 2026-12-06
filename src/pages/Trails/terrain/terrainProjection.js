export const METRES_PER_SCENE_UNIT = 1000

/**
 * Maps geographic points onto the terrain mesh.
 * Scene units are kilometres; x runs east, y up, z south, origin at the
 * centre of the model and at the lowest elevation.
 * Uses the same grid mapping as buildTerrainGeometry, so lines sit on the mesh.
 */
export const createTerrainProjection = (
  { metadata, elevations },
  verticalExaggeration
) => {
  const { columns, rows, widthMetres, depthMetres, bounds } = metadata

  const heightAt = (column, row) =>
    elevations[
      Math.min(rows - 1, Math.max(0, row)) * columns +
        Math.min(columns - 1, Math.max(0, column))
    ]

  const elevationAtGrid = (column, row) => {
    const left = Math.floor(column)
    const top = Math.floor(row)
    const across = column - left
    const down = row - top
    const upper =
      heightAt(left, top) * (1 - across) + heightAt(left + 1, top) * across
    const lower =
      heightAt(left, top + 1) * (1 - across) +
      heightAt(left + 1, top + 1) * across
    return upper * (1 - down) + lower * down
  }

  /** Fraction (0..1) across the model from the west and north edges. */
  const toFraction = ([longitude, latitude]) => ({
    east: (longitude - bounds.west) / (bounds.east - bounds.west),
    south: (bounds.north - latitude) / (bounds.north - bounds.south)
  })

  const elevationAt = (point) => {
    const { east, south } = toFraction(point)
    return elevationAtGrid(east * (columns - 1), south * (rows - 1))
  }

  const distanceMetres = (a, b) => {
    const from = toFraction(a)
    const to = toFraction(b)
    return Math.hypot(
      (to.east - from.east) * widthMetres,
      (to.south - from.south) * depthMetres
    )
  }

  /** Scene position [x, y, z] of a [longitude, latitude] point. */
  const toScene = (point, metresAboveGround = 0) => {
    const { east, south } = toFraction(point)
    const elevation = elevationAt(point)
    return [
      ((east - 0.5) * widthMetres) / METRES_PER_SCENE_UNIT,
      ((elevation - metadata.minElevation) * verticalExaggeration +
        metresAboveGround) /
        METRES_PER_SCENE_UNIT,
      ((south - 0.5) * depthMetres) / METRES_PER_SCENE_UNIT
    ]
  }

  const halfWidth = widthMetres / METRES_PER_SCENE_UNIT / 2
  const halfDepth = depthMetres / METRES_PER_SCENE_UNIT / 2

  /** Scene height of the ground under scene point (x, z), or null off the grid. */
  const groundHeightAt = (x, z) => {
    if (Math.abs(x) > halfWidth || Math.abs(z) > halfDepth) return null
    const elevation = elevationAtGrid(
      (x / (2 * halfWidth) + 0.5) * (columns - 1),
      (z / (2 * halfDepth) + 0.5) * (rows - 1)
    )
    return (
      ((elevation - metadata.minElevation) * verticalExaggeration) /
      METRES_PER_SCENE_UNIT
    )
  }

  return { toScene, distanceMetres, groundHeightAt }
}
