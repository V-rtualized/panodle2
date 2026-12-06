const express = require('express')
const path = require('path')

const app = express()
const PORT = process.env.PORT || 3000

// Import API routes
const runsRoutes = require('./api/routes/runs')
const dailyRoutes = require('./api/routes/daily')
const runMapRoutes = require('./api/routes/runMap')
const round2Routes = require('./api/routes/round2')
const leaderboardRoutes = require('./api/routes/leaderboard')
const pool = require('./api/db/pool')
const { createLeaderboardTables } = require('./api/db/leaderboardTables')

// Middleware
app.use(express.json({ limit: '1mb' }))
app.use(express.urlencoded({ extended: true }))

// Health check endpoint
app.get('/health', (req, res) => {
  res.status(200).json({
    status: 'ok',
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
    service: 'panodle-v2',
    version: '2.0.0'
  })
})

// API routes (must come before static files)
app.use('/api/runs', runsRoutes)
app.use('/api/daily', dailyRoutes)
app.use('/api/run-map', runMapRoutes)
app.use('/api/round2', round2Routes)
app.use('/api/leaderboard', leaderboardRoutes)

// Serve static files from the React build directory
app.use(express.static(path.join(__dirname, 'build')))

// Handle React routing - return index.html for all other routes
app.use((req, res) => {
  res.sendFile(path.join(__dirname, 'build', 'index.html'))
})

// The game works without the database; only the leaderboard needs it.
createLeaderboardTables(pool).catch((error) =>
  console.error('Leaderboard tables not ready:', error.message)
)

app.listen(PORT, '0.0.0.0', () => {
  console.log(`Server is running on http://0.0.0.0:${PORT}`)
  console.log(`Health check available at http://0.0.0.0:${PORT}/health`)
  console.log(`API available at http://0.0.0.0:${PORT}/api`)
})
