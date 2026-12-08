const { isOutYet } = require('./mountainDate')

afterEach(() => {
  delete process.env.ALLOW_FUTURE_DATES
})

test('today and past dates are out, future dates are not', () => {
  expect(isOutYet('2026-12-05', '2026-12-05')).toBe(true)
  expect(isOutYet('2026-01-01', '2026-12-05')).toBe(true)
  expect(isOutYet('2026-12-06', '2026-12-05')).toBe(false)
})

test('ALLOW_FUTURE_DATES=true opens future dates for testing', () => {
  process.env.ALLOW_FUTURE_DATES = 'true'
  expect(isOutYet('2026-12-06', '2026-12-05')).toBe(true)
})

test('nothing is out after the last day, even with future dates open', () => {
  expect(isOutYet('2026-12-31', '2027-01-05')).toBe(true)
  expect(isOutYet('2027-01-01', '2027-01-05')).toBe(false)
  process.env.ALLOW_FUTURE_DATES = 'true'
  expect(isOutYet('2027-01-01', '2026-12-05')).toBe(false)
})
