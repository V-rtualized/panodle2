import React, { useEffect, useRef } from 'react'
import * as THREE from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { buildTerrainGeometry } from './terrain/buildTerrainGeometry'
import { buildBaseGeometry } from './terrain/buildBaseGeometry'
import {
  buildItemLines,
  buildTrailLines,
  createHighlightLine,
  fadeItemLines,
  styleGameLines
} from './terrain/buildTrailLines'
import {
  buildTrailLabelItems,
  buildZoneLabelItems
} from './terrain/trailLabelItems'
import { createLabelLayer } from './terrain/labelLayer'
import { createTerrainProjection } from './terrain/terrainProjection'
import { addContourLines } from './terrain/contourLines'

const VERTICAL_EXAGGERATION = 1.2
// Aspect ratio below which the camera backs off so the whole model fits.
const WIDE_ASPECT = 0.9
const BACKGROUND_COLOR = 0x0f172a
const BASE_COLOR = 0x334155
// Depth of the solid block under the lowest valley, in kilometres.
const BASE_DEPTH = 0.25
const CONTOUR_INTERVAL_METRES = 100

// The ski slopes face north-west, toward the village, so the first view
// looks at them from that side.
const START_DIRECTION = new THREE.Vector3(-1, 1.1, -1.2).normalize()
// How much wider than the ski area the view starts.
const SKI_AREA_FRAMING = 1.7
// The game's first view on a phone: closer in, with the centre moved by a
// part of the ski area's size. Chosen by hand on a phone.
const PHONE_QUERY = '(max-width: 767px)'
const PHONE_START_VIEW = {
  zoom: 1.433,
  pan: new THREE.Vector3(-0.048, -0.039, 0.005)
}

// Marks the lift or run being edited.
const CURRENT_COLOR = '#f472b6'
// Marks the game's answer once it is found.
const ANSWER_COLOR = '#34d399'

// Pick distance (pixels) from a finger to a line, and how far a press may
// move and still count as a tap.
const TOUCH_PICK_PIXELS = 24
const TOUCH_TAP_PIXELS = 10
const MOUSE_TAP_PIXELS = 5

const fittedDistance = (size, aspect) =>
  size * 1.2 * Math.max(1, WIDE_ASPECT / aspect)

/**
 * gameRuns ([{key, name, difficulty, osmIds}]) gives one line per game run
 * and lift, each styled on its own (run map editor and the game).
 * showZones tints each zone's ground and labels it.
 */
const createScene = (terrain, comparison, gameRuns, showZones) => {
  const scene = new THREE.Scene()
  scene.background = new THREE.Color(BACKGROUND_COLOR)
  scene.fog = new THREE.Fog(BACKGROUND_COLOR, 1, 2)

  const { geometry, width, depth } = buildTerrainGeometry(
    terrain,
    VERTICAL_EXAGGERATION,
    showZones
  )
  const material = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.95,
    metalness: 0
  })
  addContourLines(material, {
    baseElevation: terrain.metadata.minElevation,
    verticalExaggeration: VERTICAL_EXAGGERATION,
    intervalMetres: CONTOUR_INTERVAL_METRES
  })
  scene.add(new THREE.Mesh(geometry, material))

  const baseGeometry = buildBaseGeometry(geometry, -BASE_DEPTH)
  const baseMaterial = new THREE.MeshStandardMaterial({
    color: BASE_COLOR,
    roughness: 1,
    side: THREE.DoubleSide
  })
  scene.add(new THREE.Mesh(baseGeometry, baseMaterial))

  const projection = createTerrainProjection(terrain, VERTICAL_EXAGGERATION)
  const items = comparison
    ? []
    : [
        ...buildTrailLabelItems(terrain.trails, projection, gameRuns),
        ...(showZones ? buildZoneLabelItems(terrain.metadata, projection) : [])
      ]
  const itemLines = gameRuns ? buildItemLines(items) : new Map()
  const trailLines = gameRuns
    ? { lines: [...itemLines.values()] }
    : buildTrailLines(terrain.trails, projection, comparison)
  trailLines.lines.forEach((line) => scene.add(line))
  const highlight = createHighlightLine()
  scene.add(highlight.line)
  const currentHighlight = createHighlightLine(
    gameRuns && !showZones ? CURRENT_COLOR : ANSWER_COLOR
  )
  scene.add(currentHighlight.line)
  // The run the player selected in the game, before confirming it.
  const selection = createHighlightLine(CURRENT_COLOR)
  scene.add(selection.line)

  scene.add(new THREE.HemisphereLight(0xdbeafe, 0x1e293b, 1.1))
  const sun = new THREE.DirectionalLight(0xfff4e0, 2.2)
  sun.position.set(-6, 8, -4)
  scene.add(sun)

  const skiArea = new THREE.Box3()
  trailLines.lines.forEach((line) => {
    line.geometry.computeBoundingBox()
    skiArea.union(line.geometry.boundingBox)
  })
  const skiAreaSize = skiArea.getSize(new THREE.Vector3())

  return {
    scene,
    modelSize: Math.max(width, depth),
    skiArea,
    focus: skiArea.getCenter(new THREE.Vector3()),
    focusSize: Math.max(skiAreaSize.x, skiAreaSize.z) * SKI_AREA_FRAMING,
    lineMaterials: [
      ...trailLines.lines.map((line) => line.material),
      highlight.material,
      currentHighlight.material,
      selection.material
    ],
    highlight,
    currentHighlight,
    selection,
    itemLines,
    labelItems: items,
    groundHeightAt: projection.groundHeightAt,
    dispose: () => {
      geometry.dispose()
      material.dispose()
      baseGeometry.dispose()
      baseMaterial.dispose()
      trailLines.lines.forEach((line) => {
        line.geometry.dispose()
        line.material.dispose()
      })
      ;[highlight, currentHighlight, selection].forEach(
        ({ line, material }) => {
          line.geometry.dispose()
          material.dispose()
        }
      )
    }
  }
}

/**
 * editor (optional): { gameRuns, currentKey, continuationKeys, onToggle }.
 * The current item and its continuations are drawn at full strength and
 * labelled; a click on any line calls onToggle with its key.
 *
 * game (optional): { gameRuns, litKeys, markedKeys, focus, hoverKey,
 *   babyMode, hideRunNames, namelessKeys, onSelectRun }.
 *   babyMode colours every run and lets every run be hovered; only lit
 *   runs get labels.
 *   hideRunNames: no run gets a label or hover (lifts and zones still do).
 *   namelessKeys: these runs get no label and no hover, even when lit.
 *   Baby mode still lets every run be hovered.
 *   onSelectRun(key): every run can be hovered (highlight only, no name
 *   unless the run shows a name), and a click on a run calls it.
 *   selectedKey: the selected run, marked in pink.
 * Lifts and lit runs show in colour with labels and can be hovered; other
 * runs are see-through grey. Zones are tinted. markedKeys (the answer, a
 * route) get a
 * green mark; a new focus object ({ key }) moves the view to that run, even
 * the same run again; hoverKey marks a
 * run as if the pointer were on it.
 */
const TerrainViewer = ({
  terrain,
  comparison = null,
  showLabels = true,
  editor = null,
  game = null,
  inset = null
}) => {
  const containerRef = useRef(null)
  const labelLayerRef = useRef(null)
  const sceneRef = useRef(null)
  const showLabelsRef = useRef(showLabels)
  showLabelsRef.current = showLabels
  const editorRef = useRef(editor)
  editorRef.current = editor
  const insetRef = useRef(inset)
  insetRef.current = inset
  const gameRef = useRef(game)
  gameRef.current = game
  const gameRuns = editor?.gameRuns ?? game?.gameRuns ?? null
  const showZones = Boolean(game)

  useEffect(() => {
    const container = containerRef.current
    const {
      scene,
      modelSize,
      skiArea,
      focus,
      focusSize,
      lineMaterials,
      highlight,
      currentHighlight,
      selection,
      itemLines,
      labelItems,
      groundHeightAt,
      dispose
    } = createScene(terrain, comparison, gameRuns, showZones)

    const startView =
      showZones && window.matchMedia(PHONE_QUERY).matches
        ? PHONE_START_VIEW
        : { zoom: 1, pan: new THREE.Vector3() }
    const startTarget = focus.clone().addScaledVector(startView.pan, focusSize)
    const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 100)
    camera.position.copy(startTarget).add(START_DIRECTION)

    const renderer = new THREE.WebGLRenderer({ antialias: true })
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    container.appendChild(renderer.domElement)

    const controls = new OrbitControls(camera, renderer.domElement)
    controls.target.copy(startTarget)
    controls.enableDamping = true
    // Right button (or two fingers) pans. The point the camera looks at
    // stays over the model, so the mountain cannot be lost off screen.
    controls.enablePan = true
    const panLimit = skiArea.clone().expandByScalar(focusSize * 0.25)
    // Move the camera back by the same amount as the target, so a pan past
    // the limit stops instead of turning the view.
    controls.addEventListener('change', () => {
      const clamped = controls.target.clone().clamp(panLimit.min, panLimit.max)
      camera.position.add(clamped.clone().sub(controls.target))
      controls.target.copy(clamped)
    })
    const labelLayer = createLabelLayer({
      container,
      items: labelItems,
      groundHeightAt,
      onPick: (item) => highlight.show(item ? item.lines : null)
    })
    labelLayer.setShowLabels(showLabelsRef.current)
    labelLayerRef.current = labelLayer

    // Hover marks a run with the mouse; a tap (press without a drag) marks
    // one on touch screens, and a tap on empty ground clears it. A finger
    // is less exact than a mouse, so it gets a wider pick area and may move
    // a little more during a tap.
    const canvas = renderer.domElement
    const isTouch = (event) => event.pointerType !== 'mouse'
    const pickPixelsFor = (event) =>
      isTouch(event) ? TOUCH_PICK_PIXELS : undefined
    const pointAtEvent = (event) => {
      const box = canvas.getBoundingClientRect()
      labelLayer.pointAt(
        event.clientX - box.left,
        event.clientY - box.top,
        camera,
        box.width,
        box.height,
        pickPixelsFor(event)
      )
    }
    let pressedAt = null
    const onPointerMove = (event) => {
      if (event.pointerType === 'mouse' && event.buttons === 0) {
        pointAtEvent(event)
      }
    }
    const onPointerDown = (event) => {
      pressedAt = [event.clientX, event.clientY]
    }
    const onPointerUp = (event) => {
      const isTap =
        pressedAt &&
        Math.hypot(event.clientX - pressedAt[0], event.clientY - pressedAt[1]) <
          (isTouch(event) ? TOUCH_TAP_PIXELS : MOUSE_TAP_PIXELS)
      if (!isTap) return
      const onSelectRun = gameRef.current?.onSelectRun
      const currentEditor = editorRef.current
      if (event.button !== 0 || !(currentEditor || onSelectRun)) {
        pointAtEvent(event)
        return
      }
      const box = canvas.getBoundingClientRect()
      const item = labelLayer.itemAt(
        event.clientX - box.left,
        event.clientY - box.top,
        camera,
        box.width,
        box.height,
        pickPixelsFor(event)
      )
      if (item && currentEditor) currentEditor.onToggle(item.key)
      if (item && onSelectRun) onSelectRun(item.key)
    }
    // A finger "leaves" as soon as it lifts, which would clear the run it
    // just tapped; only a mouse that leaves the map clears the mark.
    const onPointerLeave = (event) => {
      if (!isTouch(event)) labelLayer.pointAt(null, null)
    }
    canvas.addEventListener('pointermove', onPointerMove)
    canvas.addEventListener('pointerdown', onPointerDown)
    canvas.addEventListener('pointerup', onPointerUp)
    canvas.addEventListener('pointerleave', onPointerLeave)

    // Panels over the map (inset, in pixels) move the map's centre into
    // the open area.
    const applyInset = () => {
      const { clientWidth, clientHeight } = container
      const {
        top = 0,
        right = 0,
        bottom = 0,
        left = 0
      } = insetRef.current ?? {}
      camera.setViewOffset(
        clientWidth,
        clientHeight,
        (right - left) / 2,
        (bottom - top) / 2,
        clientWidth,
        clientHeight
      )
      return {
        width: Math.max(1, clientWidth - left - right),
        height: Math.max(1, clientHeight - top - bottom)
      }
    }

    sceneRef.current = {
      applyInset,
      camera,
      controls,
      panLimit,
      itemLines,
      highlight,
      currentHighlight,
      selection,
      itemsByKey: new Map(labelItems.map((item) => [item.key, item])),
      canvas
    }

    controls.minDistance = focusSize * 0.25
    controls.maxPolarAngle = Math.PI * 0.45

    const resize = () => {
      const { clientWidth, clientHeight } = container
      renderer.setSize(clientWidth, clientHeight)
      lineMaterials.forEach((lineMaterial) =>
        lineMaterial.resolution.set(clientWidth, clientHeight)
      )
      camera.aspect = clientWidth / clientHeight
      const open = applyInset()
      camera.updateProjectionMatrix()
      const fitted = fittedDistance(focusSize, open.width / open.height)
      const distance = fitted / startView.zoom
      const direction = camera.position.clone().sub(controls.target).normalize()
      camera.position.copy(controls.target).addScaledVector(direction, distance)
      controls.maxDistance = Math.max(fitted, modelSize) * 1.6
      scene.fog.near = fitted * 0.9
      scene.fog.far = fitted * 2.5
    }
    const resizeObserver = new window.ResizeObserver(resize)
    resizeObserver.observe(container)
    resize()

    renderer.setAnimationLoop(() => {
      controls.update()
      renderer.render(scene, camera)
      labelLayer.update(camera, container.clientWidth, container.clientHeight)
    })

    return () => {
      renderer.setAnimationLoop(null)
      canvas.removeEventListener('pointermove', onPointerMove)
      canvas.removeEventListener('pointerdown', onPointerDown)
      canvas.removeEventListener('pointerup', onPointerUp)
      canvas.removeEventListener('pointerleave', onPointerLeave)
      labelLayer.dispose()
      labelLayerRef.current = null
      sceneRef.current = null
      resizeObserver.disconnect()
      controls.dispose()
      dispose()
      renderer.dispose()
      container.removeChild(renderer.domElement)
    }
  }, [terrain, comparison, gameRuns, showZones])

  useEffect(() => {
    labelLayerRef.current?.setShowLabels(showLabels)
  }, [showLabels])

  // A panel that grows or shrinks moves the centre, but keeps the zoom.
  const insetKey = inset
    ? [inset.top, inset.right, inset.bottom, inset.left].join()
    : ''
  useEffect(() => {
    const parts = sceneRef.current
    if (!parts) return
    parts.applyInset()
    parts.camera.updateProjectionMatrix()
  }, [insetKey])

  const litKeys = game?.litKeys
  const markedKeys = game?.markedKeys
  const markedList = (markedKeys ?? []).join()
  const focus = game?.focus ?? null
  const hoverKey = game?.hoverKey ?? null
  const isGame = Boolean(game)
  const babyMode = Boolean(game?.babyMode)
  const hideRunNames = Boolean(game?.hideRunNames)
  const namelessList = (game?.namelessKeys ?? []).join()
  const canSelectRun = Boolean(game?.onSelectRun)
  const selectedKey = game?.selectedKey ?? null

  useEffect(() => {
    const parts = sceneRef.current
    const labelLayer = labelLayerRef.current
    if (!isGame || !parts || !labelLayer) return
    const lit = new Set(litKeys ?? [])
    const nameless = new Set(namelessList.split(','))
    const isNameless = (item) =>
      item.kind === 'run' && (hideRunNames || nameless.has(item.key))
    const isShown = (item) =>
      (item.kind !== 'run' || lit.has(item.key)) && !isNameless(item)
    styleGameLines(
      parts.itemLines,
      parts.itemsByKey,
      (key) => lit.has(key),
      babyMode
    )
    labelLayer.setLabelFilter(isShown)
    labelLayer.setPickFilter((item) => {
      if (item.kind === 'zone') return false
      if (canSelectRun) return item.kind === 'run'
      if (babyMode) return true
      return (item.kind === 'lift' || lit.has(item.key)) && !isNameless(item)
    })
    labelLayer.setHoverNameFilter(babyMode ? null : (item) => !isNameless(item))
  }, [
    isGame,
    litKeys,
    babyMode,
    hideRunNames,
    namelessList,
    canSelectRun,
    terrain,
    gameRuns
  ])

  useEffect(() => {
    const parts = sceneRef.current
    if (!parts) return
    parts.canvas.style.cursor = canSelectRun ? 'pointer' : ''
  }, [canSelectRun, terrain, gameRuns])

  useEffect(() => {
    const parts = sceneRef.current
    if (!parts) return
    parts.selection.show(parts.itemsByKey.get(selectedKey)?.lines ?? null)
  }, [selectedKey, terrain, gameRuns])

  useEffect(() => {
    const parts = sceneRef.current
    if (!isGame || !parts) return
    const lines = markedList
      .split(',')
      .flatMap((key) => parts.itemsByKey.get(key)?.lines ?? [])
    parts.currentHighlight.show(lines.length > 0 ? lines : null)
  }, [isGame, markedList, terrain, gameRuns])

  useEffect(() => {
    const parts = sceneRef.current
    if (!isGame || !parts) return undefined
    const item = parts.itemsByKey.get(hoverKey)
    if (!item) return undefined
    parts.highlight.show(item.lines)
    return () => parts.highlight.show(null)
  }, [isGame, hoverKey, terrain, gameRuns])

  // A new focus moves the view to that run, keeping the camera's angle.
  useEffect(() => {
    const parts = sceneRef.current
    const item = parts?.itemsByKey.get(focus?.key)
    if (!isGame || !item) return
    const { camera, controls, panLimit } = parts
    const target = new THREE.Vector3(...item.anchor).clamp(
      panLimit.min,
      panLimit.max
    )
    camera.position.add(target.clone().sub(controls.target))
    controls.target.copy(target)
  }, [isGame, focus, terrain, gameRuns])

  const currentKey = editor?.currentKey ?? null
  const continuationKeys = editor?.continuationKeys

  useEffect(() => {
    const parts = sceneRef.current
    const labelLayer = labelLayerRef.current
    if (!parts || !labelLayer || !currentKey) return
    const chosen = new Set([currentKey, ...(continuationKeys ?? [])])
    fadeItemLines(parts.itemLines, (key) => chosen.has(key))
    labelLayer.setLabelFilter((item) => chosen.has(item.key))
  }, [currentKey, continuationKeys, terrain, gameRuns])

  // Mark the current item and turn the view to it.
  useEffect(() => {
    const parts = sceneRef.current
    const item = parts?.itemsByKey.get(currentKey)
    if (!item) return
    parts.currentHighlight.show(item.lines)
    const { camera, controls, panLimit } = parts
    const target = new THREE.Vector3(...item.anchor).clamp(
      panLimit.min,
      panLimit.max
    )
    camera.position.add(target.clone().sub(controls.target))
    controls.target.copy(target)
  }, [currentKey, terrain, gameRuns])

  return (
    <div
      ref={containerRef}
      style={{
        width: '100%',
        height: '100%',
        position: 'relative',
        overflow: 'hidden',
        touchAction: 'none'
      }}
    />
  )
}

export default TerrainViewer
