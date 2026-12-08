import { groupByYear, isInArchive } from './dateUtils'

test('groupByYear keeps the order and starts a group at each new year', () => {
  expect(groupByYear(['2026-12-07', '2026-12-05', '2025-12-31'])).toEqual([
    { year: '2026', items: ['2026-12-07', '2026-12-05'] },
    { year: '2025', items: ['2025-12-31'] }
  ])
  const games = [{ date: '2025-12-30' }]
  expect(groupByYear(games, (game) => game.date)).toEqual([
    { year: '2025', items: games }
  ])
})

test('the archive ends at the season’s last day', () => {
  expect(isInArchive('2026-12-31')).toBe(true)
  expect(isInArchive('2027-01-01')).toBe(false)
})
