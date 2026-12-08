import { isRoundDone } from './playedRounds'

test('round 1 is done when its saved game is over', () => {
  window.localStorage.clear()
  expect(isRoundDone('2026-12-06', 1)).toBe(false)
  window.localStorage.setItem(
    'panodle_game_2026-12-06',
    JSON.stringify({ guessIds: ['a'], gameOver: false })
  )
  expect(isRoundDone('2026-12-06', 1)).toBe(false)
  window.localStorage.setItem(
    'panodle_game_2026-12-06',
    JSON.stringify({ guessIds: ['a'], gameOver: true })
  )
  expect(isRoundDone('2026-12-06', 1)).toBe(true)
})

test('round 2 is done when the day reached its round 2 board', () => {
  window.localStorage.clear()
  window.localStorage.setItem('panodle.flow.2026-12-06.stage', 'round2')
  expect(isRoundDone('2026-12-06', 2)).toBe(false)
  window.localStorage.setItem('panodle.flow.2026-12-06.stage', 'board2')
  expect(isRoundDone('2026-12-06', 2)).toBe(true)
  expect(isRoundDone('2026-12-06', 1)).toBe(false)
})
