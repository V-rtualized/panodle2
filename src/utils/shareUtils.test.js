import { round2ShareLines } from './shareUtils'

describe('round2ShareLines', () => {
  it('shows found runs as green and missed runs as black', () => {
    const game = { type: 'nameAll', total: 6 }
    const state = { found: ['a', 'b', 'c', 'd'] }
    expect(round2ShareLines(game, state, [])).toBe(
      'Round 2: 4/6 runs\n🟩🟩🟩🟩⬛⬛'
    )
  })

  it('wraps long rows at ten squares', () => {
    const game = { type: 'nameAll', total: 12 }
    const state = { found: ['a'] }
    expect(round2ShareLines(game, state, []).split('\n')).toEqual([
      'Round 2: 1/12 runs',
      '🟩⬛⬛⬛⬛⬛⬛⬛⬛⬛',
      '⬛⬛'
    ])
  })

  it('shows trail guesses in order, green when on the trail', () => {
    const game = { type: 'trail', from: { id: 'f' }, to: { id: 't' } }
    const state = {
      done: true,
      guessCount: 3,
      par: 2,
      trail: [{ id: 'f' }, { id: 'x' }, { id: 'z' }, { id: 't' }]
    }
    expect(round2ShareLines(game, state, ['x', 'y', 'z'])).toBe(
      'Round 2: 3 guesses (best 2)\n🟩⬛🟩'
    )
  })

  it('is empty while a trail is not done', () => {
    const game = { type: 'trail', from: { id: 'f' }, to: { id: 't' } }
    expect(round2ShareLines(game, { done: false }, ['x'])).toBe('')
  })
})
