process.env.ROUND2_SCHEDULE_FILE = 'api/data/round2-samples.json'
const { checkRound2, scoreRound2, round2ForDate } = require('.')
const higherLower = require('./higherLower')
const { makeHigherLower } = require('./makeHigherLower')
const { runById } = require('./mountain')
const schedule = require('../../data/round2-schedule.json')

// Highway 1 (191 m) against Hoggsflats (156 m), longer; Highway 1 (1990)
// against Little Dipper (1980), opened first; Little Dipper (top 1,608 m)
// against Secret Forest (1,522 m), starts higher.
const DATE = '2026-12-16'
const SAMPLE = {
  type: 'higherLower',
  runs: ['highway-1', 'hoggsflats', 'little-dipper', 'secret-forest'],
  rounds: [
    { by: 'length', ask: 'higher' },
    { by: 'year', ask: 'lower' },
    { by: 'top', ask: 'higher' }
  ]
}
const ALL_RIGHT = ['highway-1', 'little-dipper', 'little-dipper']

test('higher or lower: the description shows round 1 and no values', () => {
  const game = round2ForDate(DATE)
  expect(game.type).toBe('higherLower')
  expect(game.rounds).toBe(3)
  expect(game.first.runs.map((run) => run.id)).toEqual([
    'highway-1',
    'hoggsflats'
  ])
  expect(game.first.question).toBe('Which run is longer?')
  expect(game.first.gapText).toBe('about 20% apart')
  expect(JSON.stringify(game)).not.toMatch(/value|winner|little-dipper/)
})

test('higher or lower: the next round shows only after a pick', () => {
  const start = checkRound2(DATE, [])
  expect(start.results).toEqual([])
  expect(start.next.number).toBe(1)
  expect(JSON.stringify(start)).not.toMatch(/little-dipper|secret-forest/)
  const after = checkRound2(DATE, ['highway-1'])
  expect(after.next.number).toBe(2)
  expect(after.next.runs.map((run) => run.id)).toEqual([
    'highway-1',
    'little-dipper'
  ])
  expect(JSON.stringify(after)).not.toMatch(/secret-forest/)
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
  expect(state.results[0].runs.map((run) => run.value)).toEqual([191, 156])
  expect(state.results.map((result) => result.by)).toEqual([
    'length',
    'year',
    'top'
  ])
  expect(scoreRound2(DATE, ALL_RIGHT)).toEqual({
    rankPrimary: -3,
    result: { found: 3, total: 3 }
  })
})

test('higher or lower: the right run goes on after a wrong pick', () => {
  const state = checkRound2(DATE, ['hoggsflats'])
  expect(state.results[0].right).toBe(false)
  expect(state.results[0].winner).toBe('highway-1')
  expect(state.next.runs[0].id).toBe('highway-1')
  const wrong = ['hoggsflats', 'highway-1', 'secret-forest']
  expect(checkRound2(DATE, wrong).right).toBe(0)
  expect(scoreRound2(DATE, wrong)).toEqual({
    rankPrimary: 0,
    result: { found: 0, total: 3 }
  })
})

test('higher or lower: a pick that is not in the round ends the list', () => {
  const state = checkRound2(DATE, ['highway-1', 'secret-forest', 'yeti'])
  expect(state.results).toHaveLength(1)
  expect(state.done).toBe(false)
  expect(scoreRound2(DATE, ['highway-1'])).toBeNull()
})

test('higher or lower: year counts years apart, only in round 1 or 2', () => {
  const game = higherLower.prepare('d', SAMPLE)
  const state = higherLower.check(game, ALL_RIGHT)
  const year = state.results[1]
  expect(year.question).toBe('Which run opened first?')
  expect(year.gapText).toBe('about 10 years apart')
  expect(year.unit).toBe('year')
  expect(year.runs.map((run) => run.value)).toEqual([1990, 1980])
  // As round 1 the same two are 10 years apart, not about 20.
  expect(() =>
    higherLower.prepare('d', {
      ...SAMPLE,
      runs: ['highway-1', 'little-dipper', 'hoggsflats', 'secret-forest'],
      rounds: [SAMPLE.rounds[1], SAMPLE.rounds[0], SAMPLE.rounds[2]]
    })
  ).toThrow(/10 years apart/)
  expect(() =>
    higherLower.prepare('d', {
      ...SAMPLE,
      rounds: [SAMPLE.rounds[0], SAMPLE.rounds[2], SAMPLE.rounds[1]]
    })
  ).toThrow(/round 1 or 2/)
})

test('higher or lower: the schedule check holds the gaps and measures', () => {
  const withRounds = (rounds) => ({ ...SAMPLE, rounds })
  expect(() => higherLower.prepare('d', SAMPLE)).not.toThrow()
  expect(() =>
    higherLower.prepare(
      'd',
      withRounds([SAMPLE.rounds[0], SAMPLE.rounds[1], SAMPLE.rounds[0]])
    )
  ).toThrow(/different measure/)
  // Round 1 by top: these two are not about 20% apart.
  expect(() =>
    higherLower.prepare(
      'd',
      withRounds([{ by: 'top', ask: 'higher' }, ...SAMPLE.rounds.slice(1)])
    )
  ).toThrow(/apart/)
  expect(() =>
    higherLower.prepare('d', { ...SAMPLE, runs: SAMPLE.runs.slice(0, 3) })
  ).toThrow(/4 run ids/)
  expect(() =>
    higherLower.prepare(
      'd',
      withRounds([{ by: 'length', ask: 'up' }, ...SAMPLE.rounds.slice(1)])
    )
  ).toThrow(/higher or lower/)
  expect(() =>
    higherLower.prepare(
      'd',
      withRounds([{ by: 'colour', ask: 'higher' }, ...SAMPLE.rounds.slice(1)])
    )
  ).toThrow(/"by"/)
})

test('higher or lower: Taynton Bowl runs are left out', () => {
  expect(runById.get('taynton-trail').zone).toBe('Taynton Bowl')
  expect(higherLower.isUsable('taynton-trail')).toBe(false)
  expect(() =>
    higherLower.prepare('d', {
      ...SAMPLE,
      runs: [...SAMPLE.runs.slice(0, 3), 'taynton-trail']
    })
  ).toThrow(/leaves out/)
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
    const bys = game.rounds.map((round) => round.by)
    expect(bys[2]).not.toBe('year')
    expect(bys.includes('top') && bys.includes('bottom')).toBe(false)
    expect(game.runs.every(higherLower.isUsable)).toBe(true)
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
  let yearRounds = 0
  dates.forEach((date) => {
    const game = schedule.games[date]
    expect(() => higherLower.prepare(date, game)).not.toThrow()
    const bys = game.rounds.map((round) => round.by)
    expect(bys.includes('top') && bys.includes('bottom')).toBe(false)
    expect(new Set(game.rounds.map((round) => round.ask)).size).toBe(2)
    yearRounds += bys.filter((by) => by === 'year').length
  })
  // One question about the year a run opened, over all three days.
  expect(yearRounds).toBe(1)
  // At most one day shows the same run in every round.
  const sameRunDays = dates.filter((date) => {
    const game = higherLower.prepare(date, schedule.games[date])
    const [first, ...rest] = game.rounds.map((round) => round.pair)
    return first.some((id) => rest.every((pair) => pair.includes(id)))
  })
  expect(sameRunDays).toHaveLength(1)
  // Dec 17 asks nothing about vertical drop.
  expect(
    schedule.games['2026-12-17'].rounds.map((round) => round.by)
  ).not.toContain('drop')
})
