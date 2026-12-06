import * as THREE from 'three'
import { outlineEdges } from './meshOutline'

/**
 * Side walls that drop from the edge of the terrain to a flat floor, so the
 * cut-out mountain reads as a solid block instead of a floating sheet.
 */
export const buildBaseGeometry = (terrainGeometry, floorY) => {
  const terrain = terrainGeometry.getAttribute('position')
  const positions = []
  outlineEdges(terrainGeometry.getIndex().array).forEach(([from, to]) => {
    const [x1, y1, z1] = [
      terrain.getX(from),
      terrain.getY(from),
      terrain.getZ(from)
    ]
    const [x2, y2, z2] = [terrain.getX(to), terrain.getY(to), terrain.getZ(to)]
    positions.push(x1, y1, z1, x1, floorY, z1, x2, y2, z2)
    positions.push(x2, y2, z2, x1, floorY, z1, x2, floorY, z2)
  })

  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute(
    'position',
    new THREE.Float32BufferAttribute(positions, 3)
  )
  geometry.computeVertexNormals()
  return geometry
}
