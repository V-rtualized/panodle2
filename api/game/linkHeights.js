/**
 * Heights for the links in the run map, so a trail can only go downhill.
 *
 * The run map says which runs a run leads to, but not where. When two runs
 * cross, "A leads to B" is true only at the crossing: you join B part way
 * down, and you cannot then take a run that leaves B higher up. So each
 * link gets two heights:
 *   leave  where you leave the first run
 *   join   where you join the next run
 * A link through a lift ("run leads to lift" means the run ends at the
 * lift's top) leaves at the bottom of the first run and joins at the top
 * of the next one.
 *
 * Heights come from the 3D map's height grid and the OpenStreetMap lines
 * in public/terrain.
 */
const fs = require('fs')
const path = require('path')

const TERRAIN = path.join(__dirname, '..', '..', 'public', 'terrain')
const METRES_PER_DEGREE = 111320
// Points are added along each line so no gap is longer than this.
const STEP_METRES = 10
// Points this much further apart than the closest pair still count as the
// meeting place. Of those, the highest point on the next run is used.
const MEET_SLACK_METRES = 15

const loadHeightGrid = () => {
  const metadata = JSON.parse(
    fs.readFileSync(path.join(TERRAIN, 'panorama.json'), 'utf8')
  )
  const buffer = fs.readFileSync(path.join(TERRAIN, 'panorama.bin'))
  const grid = new Uint16Array(
    buffer.buffer,
    buffer.byteOffset,
    buffer.length / 2
  )
  const { columns, rows, unitsPerMetre, bounds } = metadata
  const at = (row, column) => grid[row * columns + column] / unitsPerMetre
  return ([longitude, latitude]) => {
    const column =
      ((longitude - bounds.west) / (bounds.east - bounds.west)) * (columns - 1)
    const row =
      ((bounds.north - latitude) / (bounds.north - bounds.south)) * (rows - 1)
    const left = Math.min(columns - 2, Math.max(0, Math.floor(column)))
    const top = Math.min(rows - 2, Math.max(0, Math.floor(row)))
    const across = Math.min(1, Math.max(0, column - left))
    const down = Math.min(1, Math.max(0, row - top))
    const upper = at(top, left) * (1 - across) + at(top, left + 1) * across
    const lower =
      at(top + 1, left) * (1 - across) + at(top + 1, left + 1) * across
    return upper * (1 - down) + lower * down
  }
}

/** Points along a line in metres from a fixed corner, with heights. */
const pointsAlong = (line, toMetres, heightAt) => {
  const points = []
  line.forEach((lonLat, index) => {
    if (index > 0) {
      const from = line[index - 1]
      const [ax, ay] = toMetres(from)
      const [bx, by] = toMetres(lonLat)
      const steps = Math.ceil(Math.hypot(bx - ax, by - ay) / STEP_METRES)
      for (let step = 1; step < steps; step += 1) {
        const share = step / steps
        const between = [
          from[0] + (lonLat[0] - from[0]) * share,
          from[1] + (lonLat[1] - from[1]) * share
        ]
        points.push(toPoint(between, toMetres, heightAt))
      }
    }
    points.push(toPoint(lonLat, toMetres, heightAt))
  })
  return points
}

const toPoint = (lonLat, toMetres, heightAt) => {
  const [x, y] = toMetres(lonLat)
  return { x, y, height: heightAt(lonLat) }
}

/**
 * Builds the point lists of every game run. Returns
 *   pointsOf(run id)  -> [{x, y, height}]
 *   topOf(run id), bottomOf(run id) -> heights in metres
 */
const loadRunShapes = (runs) => {
  const heightAt = loadHeightGrid()
  const trails = JSON.parse(
    fs.readFileSync(path.join(TERRAIN, 'panorama-trails.json'), 'utf8')
  )
  const lineOf = new Map(trails.runs.map((piece) => [piece.osmId, piece.line]))
  const allPoints = trails.runs.flatMap((piece) => piece.line)
  const middleLatitude =
    allPoints.reduce((sum, [, latitude]) => sum + latitude, 0) /
    allPoints.length
  const longitudeScale = Math.cos((middleLatitude * Math.PI) / 180)
  const toMetres = ([longitude, latitude]) => [
    longitude * longitudeScale * METRES_PER_DEGREE,
    latitude * METRES_PER_DEGREE
  ]
  const shapes = new Map(
    runs.map((run) => {
      const points = run.osmIds.flatMap((osmId) =>
        lineOf.has(osmId)
          ? pointsAlong(lineOf.get(osmId), toMetres, heightAt)
          : []
      )
      const heights = points.map((point) => point.height)
      return [
        run.id,
        {
          points,
          top: Math.max(...heights),
          bottom: Math.min(...heights)
        }
      ]
    })
  )
  return {
    pointsOf: (id) => shapes.get(id)?.points ?? [],
    topOf: (id) => shapes.get(id)?.top ?? null,
    bottomOf: (id) => shapes.get(id)?.bottom ?? null
  }
}

/** Where two runs meet: { leave, join } heights, or null without shapes. */
const meetingHeights = (fromPoints, toPoints) => {
  if (fromPoints.length === 0 || toPoints.length === 0) return null
  const pairs = []
  let closest = Infinity
  fromPoints.forEach((a) =>
    toPoints.forEach((b) => {
      const distance = Math.hypot(a.x - b.x, a.y - b.y)
      if (distance > closest + MEET_SLACK_METRES) return
      closest = Math.min(closest, distance)
      pairs.push({ distance, leave: a.height, join: b.height })
    })
  )
  const near = pairs.filter(
    (pair) => pair.distance <= closest + MEET_SLACK_METRES
  )
  return near.reduce((best, pair) => (pair.join > best.join ? pair : best))
}

module.exports = { loadRunShapes, meetingHeights }
