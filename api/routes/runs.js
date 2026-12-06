const express = require('express')
const { runListForDate, isValidDate } = require('../runLists')
const { getMountainDate } = require('../utils/mountainDate')

const router = express.Router()
const SEARCH_LIMIT = 10

/**
 * Every route takes ?date=YYYY-MM-DD (default: today in Mountain Time)
 * to choose the run list that day's puzzle uses.
 */
const withRunList = (handler) => async (req, res) => {
  const date = req.query.date || getMountainDate()
  if (!isValidDate(date)) {
    return res
      .status(400)
      .json({ success: false, error: 'Date must be YYYY-MM-DD' })
  }
  try {
    await handler(req, res, runListForDate(date))
  } catch (error) {
    console.error(`Error in ${req.method} ${req.originalUrl}:`, error)
    res.status(500).json({ success: false, error: 'Failed to fetch runs' })
  }
}

/** GET /api/runs - every run in the list */
router.get(
  '/',
  withRunList(async (req, res, runList) => {
    const runs = await runList.all()
    res.json({ success: true, count: runs.length, data: runs })
  })
)

/** GET /api/runs/search?q=text - runs whose name contains the text */
router.get(
  '/search',
  withRunList(async (req, res, runList) => {
    const { q } = req.query
    if (!q) {
      return res
        .status(400)
        .json({ success: false, error: 'Query parameter "q" is required' })
    }
    const runs = await runList.search(q, SEARCH_LIMIT)
    res.json({ success: true, count: runs.length, data: runs })
  })
)

/** GET /api/runs/:id - one run */
router.get(
  '/:id',
  withRunList(async (req, res, runList) => {
    const run = await runList.findById(req.params.id)
    if (!run) {
      return res.status(404).json({ success: false, error: 'Run not found' })
    }
    res.json({ success: true, data: run })
  })
)

module.exports = router
