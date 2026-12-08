import * as THREE from 'three'
import { LineSegments2 } from 'three/examples/jsm/lines/LineSegments2.js'
import { LineSegmentsGeometry } from 'three/examples/jsm/lines/LineSegmentsGeometry.js'
import { LineMaterial } from 'three/examples/jsm/lines/LineMaterial.js'

// Spacing of extra points added along a run, so it follows the ground
// between the points OpenStreetMap stores.
const DRAPE_SPACING_METRES = 15
const RUN_METRES_ABOVE_GROUND = 12
export const LIFT_METRES_ABOVE_GROUND = 25

export const TRAIL_STYLES = {
  Green: { label: 'Green', color: '#22c55e', width: 1.75 },
  Blue: { label: 'Blue', color: '#2563eb', width: 1.75 },
  Black: { label: 'Black', color: '#020617', width: 1.75 },
  'Double Black': {
    label: 'Double Black',
    color: '#020617',
    width: 2,
    dashed: true
  },
  lift: { label: 'Lift', color: '#facc15', width: 2 }
}

const densify = (line, distanceMetres) =>
  line.flatMap((point, i) => {
    if (i === 0) return [point]
    const previous = line[i - 1]
    const steps = Math.max(
      1,
      Math.ceil(distanceMetres(previous, point) / DRAPE_SPACING_METRES)
    )
    return Array.from({ length: steps }, (_, step) => {
      const t = (step + 1) / steps
      return [
        previous[0] + (point[0] - previous[0]) * t,
        previous[1] + (point[1] - previous[1]) * t
      ]
    })
  })

const toSegmentPositions = (sceneLines) =>
  sceneLines.flatMap((points) =>
    points.slice(1).flatMap((point, i) => [...points[i], ...point])
  )

// Dash and gap lengths in scene units (kilometres).
const DASH_SIZE = 0.05
const GAP_SIZE = 0.035
const COMPARISON_WIDTH = 4

const buildLineGroup = (sceneLines, style) => {
  const geometry = new LineSegmentsGeometry()
  geometry.setPositions(toSegmentPositions(sceneLines))
  const material = new LineMaterial({
    color: new THREE.Color(style.color),
    linewidth: style.width,
    dashed: Boolean(style.dashed),
    dashSize: DASH_SIZE,
    gapSize: GAP_SIZE
  })
  const line = new LineSegments2(geometry, material)
  // Drawn after the terrain and the highlight, so both sit under the lines.
  line.renderOrder = 2
  if (style.dashed) line.computeLineDistances()
  return line
}

export const toDrapedLine = (line, projection) =>
  densify(line, projection.distanceMetres).map((point) =>
    projection.toScene(point, RUN_METRES_ABOVE_GROUND)
  )

/**
 * Only the pieces named in the comparison, each dashed in its own colour.
 * Names match OpenStreetMap exactly, so spellings that differ only in
 * capitals stay apart.
 */
const buildComparisonLines = (trails, projection, comparison) =>
  comparison.map((entry) =>
    buildLineGroup(
      trails.runs
        .filter((run) => run.name === entry.name)
        .map((run) => toDrapedLine(run.line, projection)),
      { color: entry.color, width: COMPARISON_WIDTH, dashed: true }
    )
  )

/**
 * Lines for every run (one group per difficulty) and every lift, or only
 * the comparison pieces when a comparison is given.
 * Returns the groups and the line materials, which need the canvas size.
 */
export const buildTrailLines = (trails, projection, comparison = null) => {
  if (comparison) {
    const lines = buildComparisonLines(trails, projection, comparison)
    return { lines, materials: lines.map((line) => line.material) }
  }

  const runsByStyle = new Map()
  trails.runs.forEach((run) => {
    const styleKey = run.difficulty
    const sceneLine = toDrapedLine(run.line, projection)
    runsByStyle.set(styleKey, [...(runsByStyle.get(styleKey) ?? []), sceneLine])
  })

  const liftLines = trails.lifts.map((lift) =>
    lift.line.map((point) =>
      projection.toScene(point, LIFT_METRES_ABOVE_GROUND)
    )
  )

  const lines = [
    ...[...runsByStyle].map(([styleKey, sceneLines]) =>
      buildLineGroup(sceneLines, TRAIL_STYLES[styleKey])
    ),
    buildLineGroup(liftLines, TRAIL_STYLES.lift)
  ]
  return { lines, materials: lines.map((line) => line.material) }
}

const HIGHLIGHT_WIDTH = 7

/**
 * A wide line (white unless `color` is given) drawn under the trail lines,
 * to mark one run or lift.
 * show(sceneLines) moves it onto those lines; show(null) hides it.
 */
export const createHighlightLine = (color = '#ffffff') => {
  const line = buildLineGroup(
    [
      [
        [0, 0, 0],
        [0, 0, 0]
      ]
    ],
    { color, width: HIGHLIGHT_WIDTH }
  )
  line.material.depthWrite = false
  line.renderOrder = 1
  line.visible = false
  const show = (sceneLines) => {
    line.visible = Boolean(sceneLines)
    if (!sceneLines) return
    line.geometry.dispose()
    line.geometry = new LineSegmentsGeometry()
    line.geometry.setPositions(toSegmentPositions(sceneLines))
  }
  return { line, material: line.material, show }
}

// Opacity of a line that is not part of the current choice in the editor.
const FAINT_OPACITY = 0.22

/**
 * One line object per item ({key, kind, difficulty, lines}), so each can
 * be faded on its own. Returns Map(key -> line).
 */
export const buildItemLines = (items) =>
  new Map(
    items
      .filter((item) => item.kind !== 'zone')
      .map((item) => {
        const style =
          item.kind === 'lift'
            ? TRAIL_STYLES.lift
            : TRAIL_STYLES[item.difficulty]
        const line = buildLineGroup(item.lines, style)
        line.material.transparent = true
        return [item.key, line]
      })
  )

const UNLIT_COLOR = '#cbd5e1'
const UNLIT_OPACITY = 0.3

// In baby mode, runs not yet guessed keep their colour but are a little
// see-through, so guessed runs still stand out.
const BABY_UNLIT_OPACITY = 0.75

/**
 * The game's map: lifts and the runs `isLit` accepts in their own colours;
 * every other run a see-through grey line, or with colourAll (baby mode)
 * in its own colour too.
 */
export const styleGameLines = (linesByKey, itemsByKey, isLit, colourAll) =>
  linesByKey.forEach((line, key) => {
    const item = itemsByKey.get(key)
    const style =
      item.kind === 'lift' ? TRAIL_STYLES.lift : TRAIL_STYLES[item.difficulty]
    if (colourAll && item.kind !== 'lift' && !isLit(key)) {
      line.material.color.set(style.color)
      line.material.dashed = Boolean(style.dashed)
      line.material.opacity = BABY_UNLIT_OPACITY
      line.material.linewidth = style.width
      return
    }
    const lit = item.kind === 'lift' || isLit(key)
    // Only a coloured line shows its difficulty's dashes; grey lines are solid.
    line.material.dashed = lit && Boolean(style.dashed)
    line.material.color.set(lit ? style.color : UNLIT_COLOR)
    line.material.opacity = lit ? 1 : UNLIT_OPACITY
    line.material.linewidth = lit ? style.width : 1.25
  })

/** Full strength for the keys `isStrong` accepts, faint for the rest. */
export const fadeItemLines = (linesByKey, isStrong) =>
  linesByKey.forEach((line, key) => {
    line.material.opacity = isStrong(key) ? 1 : FAINT_OPACITY
  })
