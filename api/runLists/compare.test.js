const { compareMountainRuns } = require('./compare')

const run = (values) => ({
  id: 'a',
  lift: 'Toby',
  zone: 'Mile 1',
  difficulty: 'Blue',
  terrain: 'Groomed',
  length: 500,
  max_slope: 20,
  starting_elevation: 1500,
  year: 1990,
  ...values
})

test('start altitude and year give higher and lower arrows', () => {
  const hints = compareMountainRuns(
    run({ id: 'b', starting_elevation: 1400, year: 2001 }),
    run()
  )
  expect(hints.starting_elevation).toBe('higher')
  expect(hints.year).toBe('lower')
  expect(compareMountainRuns(run(), run()).year).toBe('correct')
})

test('an unknown year: a match when both are unknown, else no arrow', () => {
  expect(compareMountainRuns(run({ year: null }), run()).year).toBe('incorrect')
  expect(compareMountainRuns(run(), run({ year: null })).year).toBe('incorrect')
  expect(
    compareMountainRuns(run({ year: null }), run({ year: null })).year
  ).toBe('correct')
})
