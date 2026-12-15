process.env.ROUND2_SCHEDULE_FILE = 'api/data/round2-samples.json'
const { checkRound2, scoreRound2, round2ForDate } = require('.')
const higherLower = require('./higherLower')
const { makeHigherLower } = require('./makeHigherLower')
const schedule = require('../../data/round2-schedule.json')

// Tree Time against Messerli's Mile by top (higher), the winner against
// Yeti by bottom (lower), the winner against B-1st by steepness (higher).
const DATE = '2026-12-16'
const ALL_RIGHT = ['tree-time', 'yeti', 'yeti']

test('higher or lower: the description shows round 1 and no values', () => {
  const game = round2ForDate(DATE)
  expect(game.type).toBe('higherLower')
  expect(game.rounds).toBe(3)
  expect(game.first.runs.map((run) => run.id)).toEqual([
    'tree-time',
    'messerli-s-mile'
  ])
  expect(game.first.question).toBe('Which run starts higher up?')
  expect(JSON.stringify(game)).not.toMatch(/value|winner|yeti/)
})

test('higher or lower: the next round shows only after a pick', () => {
  const start = checkRound2(DATE, [])
  expect(start.results).toEqual([])
  expect(start.next.number).toBe(1)
  expect(JSON.stringify(start)).not.toMatch(/yeti|b-1st/)
  const after = checkRound2(DATE, ['tree-time'])
  expect(after.next.number).toBe(2)
  expect(after.next.runs.map((run) => run.id)).toEqual(['tree-time', 'yeti'])
  expect(JSON.stringify(after)).not.toMatch(/b-1st/)
})

test('higher or lower: all right scores 3 with both values shown', () => {
  const state = checkRound2(DATE, ALL_RIGHT)
  expect(state.done).toBe(true)
  expect(state.next).toBeNull()
  expect(state.results.map((result) => result.right)).toEqual([
    true,
    true,
    true
  ])
  expect(state.results[0].runs.every((run) => run.value > 0)).toBe(true)
  expect(state.results.map((result) => result.by)).toEqual([
    'top',
    'bottom',
    'steepness'
  ])
  expect(scoreRound2(DATE, ALL_RIGHT)).toEqual({
    rankPrimary: -3,
    result: { found: 3, total: 3 }
  })
})

test('higher or lower: the right run goes on after a wrong pick', () => {
  const state = checkRound2(DATE, ['messerli-s-mile'])
  expect(state.results[0].right).toBe(false)
  expect(state.results[0].winner).toBe('tree-time')
  expect(state.next.runs[0].id).toBe('tree-time')
  const done = checkRound2(DATE, ['messerli-s-mile', 'tree-time', 'b-1st'])
  expect(done.right).toBe(0)
  expect(scoreRound2(DATE, ['messerli-s-mile', 'tree-time', 'b-1st'])).toEqual({
    rankPrimary: 0,
    result: { found: 0, total: 3 }
  })
})

test('higher or lower: a pick that is not in the round ends the list', () => {
  const state = checkRound2(DATE, ['tree-time', 'b-1st', 'yeti'])
  expect(state.results).toHaveLength(1)
  expect(state.done).toBe(false)
  expect(scoreRound2(DATE, ['tree-time'])).toBeNull()
})

test('higher or lower: the schedule check holds the gaps and measures', () => {
  const base = {
    type: 'higherLower',
    runs: ['tree-time', 'messerli-s-mile', 'yeti', 'b-1st'],
    rounds: [
      { by: 'top', ask: 'higher' },
      { by: 'bottom', ask: 'lower' },
      { by: 'steepness', ask: 'higher' }
    ]
  }
  expect(() => higherLower.prepare('d', base)).not.toThrow()
  const withRounds = (rounds) => ({ ...base, rounds })
  // Same measure twice.
  expect(() =>
    higherLower.prepare(
      'd',
      withRounds([base.rounds[0], base.rounds[1], { by: 'top', ask: 'higher' }])
    )
  ).toThrow(/different measure/)
  // Round 1 by length: these two are not about 20% apart.
  expect(() =>
    higherLower.prepare(
      'd',
      withRounds([{ by: 'length', ask: 'higher' }, ...base.rounds.slice(1)])
    )
  ).toThrow(/apart/)
  expect(() =>
    higherLower.prepare('d', { ...base, runs: base.runs.slice(0, 3) })
  ).toThrow(/4 run ids/)
  expect(() =>
    higherLower.prepare(
      'd',
      withRounds([{ by: 'top', ask: 'up' }, ...base.rounds.slice(1)])
    )
  ).toThrow(/higher or lower/)
  expect(() =>
    higherLower.prepare(
      'd',
      withRounds([{ by: 'year', ask: 'higher' }, ...base.rounds.slice(1)])
    )
  ).toThrow(/"by"/)
})

test('higher or lower: the maker gives a valid game for any date, the same each time', () => {
  const day = new Date('2027-01-01T00:00:00Z')
  for (let i = 0; i < 120; i += 1) {
    const date = new Date(day.getTime() + i * 86400000)
      .toISOString()
      .slice(0, 10)
    const game = makeHigherLower(date)
    expect(() => higherLower.prepare(date, game)).not.toThrow()
    expect(makeHigherLower(date)).toEqual(game)
  }
  const first = makeHigherLower('2026-12-17')
  const other = makeHigherLower('2026-12-21', first.runs)
  expect(other.runs.some((id) => first.runs.includes(id))).toBe(false)
})

test('higher or lower: the live schedule has the three games', () => {
  const dates = Object.entries(schedule.games)
    .filter(([, game]) => game.type === 'higherLower')
    .map(([date]) => date)
  expect(dates).toEqual(['2026-12-17', '2026-12-21', '2026-12-30'])
  dates.forEach((date) =>
    expect(() => higherLower.prepare(date, schedule.games[date])).not.toThrow()
  )
})
