const edgeKey = (a, b) => (a < b ? `${a}:${b}` : `${b}:${a}`)

/**
 * Edges of an indexed triangle mesh that belong to only one triangle: the
 * outline of the mesh. Each edge is [from, to] in its triangle's winding.
 */
export const outlineEdges = (index) => {
  const edges = new Map()
  for (let i = 0; i < index.length; i += 3) {
    const triangle = [index[i], index[i + 1], index[i + 2]]
    triangle.forEach((from, corner) => {
      const to = triangle[(corner + 1) % 3]
      const key = edgeKey(from, to)
      if (edges.has(key)) edges.delete(key)
      else edges.set(key, [from, to])
    })
  }
  return [...edges.values()]
}
