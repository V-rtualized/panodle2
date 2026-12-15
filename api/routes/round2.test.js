const express = require('express')
const crypto = require('crypto')
const http = require('http')

// A test key; the real key's hash is in api/utils/previewKey.js.
const KEY = 'test-preview-key'
process.env.ROUND2_PREVIEW_KEY_HASH = crypto
  .createHash('sha256')
  .update(KEY)
  .digest('hex')
delete process.env.ALLOW_FUTURE_DATES

const { isPreviewKey } = require('../utils/previewKey')
const router = require('./round2')

const FUTURE = '2026-12-30'
let server
let base

const start = () =>
  new Promise((resolve) => {
    const app = express()
    app.use(express.json())
    app.use('/api/round2', router)
    server = app.listen(0, '127.0.0.1', () => {
      base = `http://127.0.0.1:${server.address().port}/api/round2`
      resolve()
    })
  })

// A request to the test server: { status, body }.
const request = (method, path, headers = {}, payload) =>
  new Promise((resolve, reject) => {
    const data = payload === undefined ? null : JSON.stringify(payload)
    const req = http.request(
      `${base}${path}`,
      {
        method,
        headers: data
          ? { 'Content-Type': 'application/json', ...headers }
          : headers
      },
      (res) => {
        let text = ''
        res.on('data', (chunk) => {
          text += chunk
        })
        res.on('end', () =>
          resolve({ status: res.statusCode, body: JSON.parse(text || '{}') })
        )
      }
    )
    req.on('error', reject)
    if (data) req.write(data)
    req.end()
  })

const getGame = (date, headers) => request('GET', `?date=${date}`, headers)
const check = (date, guesses, headers) =>
  request('POST', '/check', headers, { date, guesses })

test('preview key: only the right key passes', () => {
  expect(isPreviewKey(KEY)).toBe(true)
  expect(isPreviewKey('wrong')).toBe(false)
  expect(isPreviewKey('')).toBe(false)
  expect(isPreviewKey(undefined)).toBe(false)
  expect(isPreviewKey('x'.repeat(500))).toBe(false)
})

test('a future round 2 is closed without the key and open with it', async () => {
  await start()
  try {
    // Only meaningful while the date is still ahead.
    const today = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'America/Denver'
    }).format(new Date())
    if (FUTURE <= today) return

    expect((await getGame(FUTURE)).status).toBe(404)
    expect((await getGame(FUTURE, { 'X-Preview-Key': 'wrong' })).status).toBe(
      404
    )
    expect((await check(FUTURE, [])).status).toBe(404)

    const open = await getGame(FUTURE, { 'X-Preview-Key': KEY })
    expect(open.status).toBe(200)
    expect(open.body.game.type).toBe('higherLower')

    const checked = await check(FUTURE, [], { 'X-Preview-Key': KEY })
    expect(checked.status).toBe(200)
    expect(checked.body.results).toEqual([])

    // Never past the season's last day.
    expect((await getGame('2027-01-05', { 'X-Preview-Key': KEY })).status).toBe(
      404
    )
  } finally {
    await new Promise((resolve) => server.close(resolve))
  }
})
