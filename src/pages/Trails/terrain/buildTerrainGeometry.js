import * as THREE from 'three'
import { terrainColor } from './terrainColor'
import { smoothOutline } from './smoothOutline'

const METRES_PER_SCENE_UNIT = 1000
// How much of a zone's colour is mixed into the ground colour.
const ZONE_TINT = 0.32

const hexToRgb = (hex) =>
  [1, 3, 5].map((start) => parseInt(hex.slice(start, start + 2), 16) / 255)

/**
 * Turn a heightmap into a centred mesh geometry. Only grid squares whose
 * corners are all inside the mountain mask get triangles, and the outline
 * of the cut is smoothed so it does not follow the grid steps.
 * Scene units are kilometres; x runs east, y up, z south.
 * With showZones, each zone's ground is tinted with the zone's colour.
 */
export const buildTerrainGeometry = (
  { metadata, elevations, mask, zones },
  verticalExaggeration = 1,
  showZones = false
) => {
  const zoneColors =
    showZones && zones
      ? metadata.zones.zones.map((zone) => hexToRgb(zone.color))
      : null
  const { columns, rows, widthMetres, depthMetres } = metadata
  const width = widthMetres / METRES_PER_SCENE_UNIT
  const depth = depthMetres / METRES_PER_SCENE_UNIT
  const cellWidthMetres = widthMetres / (columns - 1)
  const cellDepthMetres = depthMetres / (rows - 1)
  const baseElevation = metadata.minElevation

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

  const placeVertex = (index, column, row, elevation) => {
    positions[index * 3] = (column / (columns - 1) - 0.5) * width
    positions[index * 3 + 1] =
      ((elevation - baseElevation) * verticalExaggeration) /
      METRES_PER_SCENE_UNIT
    positions[index * 3 + 2] = (row / (rows - 1) - 0.5) * depth
  }

  const positions = new Float32Array(columns * rows * 3)
  const colors = new Float32Array(columns * rows * 3)

  for (let row = 0; row < rows; row++) {
    for (let column = 0; column < columns; column++) {
      const index = row * columns + column
      const elevation = elevations[index]

      placeVertex(index, column, row, elevation)

      const riseEastWest =
        (heightAt(column + 1, row) - heightAt(column - 1, row)) /
        (2 * cellWidthMetres)
      const riseNorthSouth =
        (heightAt(column, row + 1) - heightAt(column, row - 1)) /
        (2 * cellDepthMetres)
      const slope = Math.hypot(riseEastWest, riseNorthSouth)

      const ground = terrainColor(elevation, slope)
      const zoneColor = zoneColors && zoneColors[zones[index] - 1]
      colors.set(
        zoneColor
          ? ground.map((value, i) => value + (zoneColor[i] - value) * ZONE_TINT)
          : ground,
        index * 3
      )
    }
  }

  const indices = []
  for (let row = 0; row < rows - 1; row++) {
    for (let column = 0; column < columns - 1; column++) {
      const topLeft = row * columns + column
      const topRight = topLeft + 1
      const bottomLeft = topLeft + columns
      const bottomRight = bottomLeft + 1
      const corners = [topLeft, topRight, bottomLeft, bottomRight]
      if (corners.every((corner) => mask[corner])) {
        indices.push(topLeft, bottomLeft, topRight)
        indices.push(topRight, bottomLeft, bottomRight)
      }
    }
  }

  smoothOutline(indices, columns).forEach(([column, row], vertex) =>
    placeVertex(vertex, column, row, elevationAtGrid(column, row))
  )

  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3))
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  return { geometry, width, depth }
}
