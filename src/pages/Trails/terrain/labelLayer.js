import * as THREE from 'three'
import { TRAIL_STYLES } from './buildTrailLines'

const LIFT_COLOR = TRAIL_STYLES.lift.color
const INK = '#0f172a'
const RUN_SYMBOLS = {
  Green: '●',
  Blue: '■',
  Black: '◆',
  'Double Black': '◆◆'
}
// A run name shows once its line on screen is this many times the label width.
const RUN_ZOOM_FACTOR = 1.4
const LABEL_GAP_PIXELS = 3
const PICK_PIXELS = 12
// The hover label sits this far above the pointer.
const HOVER_OFFSET_PIXELS = 16
// With a touch, the name sits above the fingertip so the finger does not
// cover it.
const TOUCH_HOVER_OFFSET_PIXELS = 48
// The occlusion test stops this far (scene units) before the label point,
// so the ground right under the line does not hide its own label.
const OCCLUSION_CLEARANCE = 0.06
const OCCLUSION_STEPS = 40
const OCCLUSION_TOLERANCE = 0.004

const zoneStyle = (item) => ({
  position: 'absolute',
  left: '0',
  top: '0',
  display: 'none',
  whiteSpace: 'nowrap',
  willChange: 'transform',
  color: '#ffffff',
  fontSize: '12px',
  fontWeight: '800',
  letterSpacing: '1.5px',
  textTransform: 'uppercase',
  opacity: '0.85',
  textShadow: `0 0 3px ${item.color}, 0 1px 3px #0f172a, 0 0 6px #0f172a`
})

const pillStyle = (item) => {
  if (item.kind === 'zone') return zoneStyle(item)
  const isLift = item.kind === 'lift'
  return {
    position: 'absolute',
    left: '0',
    top: '0',
    display: 'none',
    whiteSpace: 'nowrap',
    lineHeight: '1.3',
    willChange: 'transform',
    background: isLift
      ? LIFT_COLOR
      : (TRAIL_STYLES[item.difficulty]?.color ?? INK),
    color: isLift ? INK : '#ffffff',
    padding: isLift ? '2px 7px' : '1px 6px',
    borderRadius: '10px',
    fontSize: isLift ? '11px' : '10px',
    fontWeight: isLift ? '700' : '600',
    boxShadow: '0 1px 3px rgba(15, 23, 42, 0.5)'
  }
}

const labelText = (item) =>
  item.kind === 'run'
    ? `${RUN_SYMBOLS[item.difficulty] ?? ''} ${item.name}`.trim()
    : item.name

const overlaps = (a, b) =>
  a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom

const screenPoint = new THREE.Vector3()

/**
 * Name pills for runs and lifts, over the terrain canvas.
 *
 * With labels shown, every lift has a pill, and a run gets one once its line
 * is long enough on screen. Pills behind the mountain or over another pill
 * are hidden; lifts and long runs claim space first.
 * With or without them, the run or lift under the pointer is marked
 * (onPick) and its name shows by the pointer.
 *
 * update() only does work when the camera, the canvas size, the setting or
 * the pointer changed.
 */
export const createLabelLayer = ({
  container,
  items,
  groundHeightAt,
  onPick
}) => {
  const layer = document.createElement('div')
  Object.assign(layer.style, {
    position: 'absolute',
    inset: '0',
    overflow: 'hidden',
    pointerEvents: 'none'
  })
  container.appendChild(layer)

  const labels = items.map((item) => {
    const element = document.createElement('div')
    Object.assign(element.style, pillStyle(item))
    element.textContent = labelText(item)
    layer.appendChild(element)
    return { item, element, width: 0, height: 0 }
  })
  labels.forEach((label) => {
    label.element.style.display = 'block'
    label.width = label.element.offsetWidth
    label.height = label.element.offsetHeight
    label.element.style.display = 'none'
  })

  let showLabels = true
  // When set, only items it accepts get pills, at any zoom.
  let labelFilter = null
  // When set, only items it accepts can be hovered or picked.
  let pickFilter = null
  // When set, a hovered item shows its name only if this accepts it.
  let hoverNameFilter = null
  let hovered = null
  let pointer = null
  let hoverOffset = HOVER_OFFSET_PIXELS
  let lastKey = ''
  let labelVersion = 0

  const toScreen = (point, camera, width, height) => {
    screenPoint.set(point[0], point[1], point[2]).project(camera)
    if (screenPoint.z > 1 || screenPoint.z < -1) return null
    return [
      ((screenPoint.x + 1) / 2) * width,
      ((1 - screenPoint.y) / 2) * height
    ]
  }

  const isBehindGround = (point, camera) => {
    const from = camera.position
    const total = Math.hypot(
      point[0] - from.x,
      point[1] - from.y,
      point[2] - from.z
    )
    const end = Math.max(0, 1 - OCCLUSION_CLEARANCE / total)
    for (let step = 1; step <= OCCLUSION_STEPS; step += 1) {
      const t = (end * step) / OCCLUSION_STEPS
      const ground = groundHeightAt(
        from.x + (point[0] - from.x) * t,
        from.z + (point[2] - from.z) * t
      )
      const y = from.y + (point[1] - from.y) * t
      if (ground !== null && y < ground - OCCLUSION_TOLERANCE) return true
    }
    return false
  }

  const screenLength = (samples, camera, width, height) => {
    const points = samples
      .map((sample) => toScreen(sample, camera, width, height))
      .filter(Boolean)
    return points
      .slice(1)
      .reduce(
        (sum, point, i) =>
          sum + Math.hypot(point[0] - points[i][0], point[1] - points[i][1]),
        0
      )
  }

  const hide = (label) => {
    label.element.style.display = 'none'
  }

  /** Shows the pill centred on (x, y), or with its bottom at y. */
  const show = (label, x, y, shiftY = '-50%') => {
    label.element.style.display = 'block'
    label.element.style.transform = `translate(${x}px, ${y}px) translate(-50%, ${shiftY})`
  }

  const placePill = (label, placed, camera, width, height) => {
    const { item } = label
    const screen = toScreen(item.anchor, camera, width, height)
    if (!screen) return false
    const isShortRun =
      !labelFilter &&
      item.kind === 'run' &&
      screenLength(item.samples, camera, width, height) <
        label.width * RUN_ZOOM_FACTOR
    if (isShortRun) return false
    const rect = {
      left: screen[0] - label.width / 2 - LABEL_GAP_PIXELS,
      right: screen[0] + label.width / 2 + LABEL_GAP_PIXELS,
      top: screen[1] - label.height / 2 - LABEL_GAP_PIXELS,
      bottom: screen[1] + label.height / 2 + LABEL_GAP_PIXELS
    }
    const fits =
      rect.left >= 0 &&
      rect.top >= 0 &&
      rect.right <= width &&
      rect.bottom <= height &&
      !placed.some((other) => overlaps(rect, other))
    if (!fits || isBehindGround(item.anchor, camera)) return false
    placed.push(rect)
    show(label, screen[0], screen[1])
    return true
  }

  const update = (camera, width, height) => {
    const key = [
      ...camera.matrixWorld.elements,
      ...camera.projectionMatrix.elements,
      width,
      height,
      showLabels,
      labelVersion,
      hovered?.key,
      pointer?.join()
    ].join()
    if (key === lastKey) return
    lastKey = key

    const placed = []
    labels.forEach((label) => {
      const showsHoverName = !hoverNameFilter || hoverNameFilter(label.item)
      if (label.item === hovered && pointer && showsHoverName) {
        return show(label, pointer[0], pointer[1] - hoverOffset, '-100%')
      }
      const isAccepted = !labelFilter || labelFilter(label.item)
      if (
        !showLabels ||
        !isAccepted ||
        !placePill(label, placed, camera, width, height)
      ) {
        hide(label)
      }
      return undefined
    })
  }

  const setShowLabels = (show) => {
    showLabels = show
    lastKey = ''
  }

  /** Limits pills to the items `filter` accepts; null shows every item. */
  const setLabelFilter = (filter) => {
    labelFilter = filter
    labelVersion += 1
  }

  /**
   * Limits the names shown on hover to the items `filter` accepts; others
   * still get the hover highlight. null shows every hovered name.
   */
  const setHoverNameFilter = (filter) => {
    hoverNameFilter = filter
    labelVersion += 1
  }

  /** Limits hover and picking to the items `filter` accepts; null allows all. */
  const setPickFilter = (filter) => {
    pickFilter = filter
    if (hovered && filter && !filter(hovered)) {
      hovered = null
      pointer = null
      onPick(null)
    }
  }

  /**
   * The item whose line passes nearest the screen point, if within
   * pickPixels.
   */
  const itemAt = (x, y, camera, width, height, pickPixels = PICK_PIXELS) => {
    let nearest = null
    let nearestDistance = pickPixels
    const pickable = pickFilter ? items.filter(pickFilter) : items
    pickable.forEach((item) =>
      item.lines.forEach((line) => {
        const points = line.map((point) =>
          toScreen(point, camera, width, height)
        )
        points.slice(1).forEach((end, i) => {
          const start = points[i]
          if (!start || !end) return
          const dx = end[0] - start[0]
          const dy = end[1] - start[1]
          const lengthSquared = dx * dx + dy * dy || 1
          const t = Math.max(
            0,
            Math.min(
              1,
              ((x - start[0]) * dx + (y - start[1]) * dy) / lengthSquared
            )
          )
          const gap = Math.hypot(x - start[0] - dx * t, y - start[1] - dy * t)
          if (gap < nearestDistance) {
            nearestDistance = gap
            nearest = item
          }
        })
      })
    )
    return nearest
  }

  /** Marks the item under the pointer; x = null clears it. */
  const pointAt = (x, y, camera, width, height, pickPixels) => {
    const item =
      x === null ? null : itemAt(x, y, camera, width, height, pickPixels)
    pointer = item ? [x, y] : null
    hoverOffset =
      pickPixels > PICK_PIXELS ? TOUCH_HOVER_OFFSET_PIXELS : HOVER_OFFSET_PIXELS
    if (item !== hovered) {
      hovered = item
      onPick(item)
    }
  }

  const dispose = () => container.removeChild(layer)

  return {
    setShowLabels,
    setLabelFilter,
    setPickFilter,
    setHoverNameFilter,
    update,
    pointAt,
    itemAt,
    dispose
  }
}
