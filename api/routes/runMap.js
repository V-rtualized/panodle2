const express = require('express')
const fs = require('fs/promises')
const path = require('path')

const router = express.Router()
const MAP_FILE = path.join(__dirname, '..', 'data', 'run-map.json')
const SUGGESTIONS_FILE = path.join(
  __dirname,
  '..',
  '..',
  'public',
  'terrain',
  'run-map-suggestions.json'
)

const readJson = async (file) => JSON.parse(await fs.readFile(file, 'utf8'))

/**
 * The checked run map: { continuations: {key: [keys]}, reviewed: [keys] }.
 * Keys are "lift:<name>" or "run:<id>", as in run-map-suggestions.json.
 */
const validMap = (body, knownKeys) => {
  const { continuations, reviewed } = body ?? {}
  const isKnownList = (list) =>
    Array.isArray(list) && list.every((key) => knownKeys.has(key))
  return (
    continuations !== null &&
    typeof continuations === 'object' &&
    Object.entries(continuations).every(
      ([key, list]) => knownKeys.has(key) && isKnownList(list)
    ) &&
    isKnownList(reviewed)
  )
}

/** GET /api/run-map - the saved map, or 404 before the first save */
router.get('/', async (req, res) => {
  try {
    res.json({ success: true, data: await readJson(MAP_FILE) })
  } catch (error) {
    if (error.code === 'ENOENT') {
      return res.status(404).json({ success: false, error: 'No map saved' })
    }
    console.error('Error reading run map:', error)
    return res.status(500).json({ success: false, error: 'Failed to read map' })
  }
})

/**
 * PUT /api/run-map - saves the map. Only when the server has
 * RUN_MAP_EDIT_KEY set and the request sends it in X-Run-Map-Key.
 */
router.put('/', async (req, res) => {
  const editKey = process.env.RUN_MAP_EDIT_KEY
  if (!editKey || req.get('X-Run-Map-Key') !== editKey) {
    return res.status(403).json({ success: false, error: 'Editing is off' })
  }
  try {
    const suggestions = await readJson(SUGGESTIONS_FILE)
    const knownKeys = new Set(suggestions.order)
    if (!validMap(req.body, knownKeys)) {
      return res.status(400).json({ success: false, error: 'Bad map' })
    }
    const map = {
      continuations: req.body.continuations,
      reviewed: req.body.reviewed,
      savedAt: new Date().toISOString()
    }
    const temporary = `${MAP_FILE}.tmp`
    await fs.writeFile(temporary, JSON.stringify(map, null, 1) + '\n')
    await fs.rename(temporary, MAP_FILE)
    return res.json({ success: true, savedAt: map.savedAt })
  } catch (error) {
    console.error('Error saving run map:', error)
    return res.status(500).json({ success: false, error: 'Failed to save map' })
  }
})

module.exports = router
