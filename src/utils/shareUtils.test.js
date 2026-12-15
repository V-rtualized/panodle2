import { round2ShareLines } from './shareUtils'

describe('round2ShareLines', () => {
  test('shows found runs as green and missed runs as black', () => {
    const game = { type: 'nameAll', total: 6 }
    const state = { found: ['a', 'b', 'c', 'd'] }
    expect(round2ShareLines(game, state, [])).toBe(
      'Round 2: 4/6 runs\n🟩🟩🟩🟩⬛⬛'
    )
  })

  test('wraps long rows at ten squares', () => {
    const game = { type: 'nameAll', total: 12 }
    const state = { found: ['a'] }
    expect(round2ShareLines(game, state, []).split('\n')).toEqual([
      'Round 2: 1/12 runs',
      '🟩⬛⬛⬛⬛⬛⬛⬛⬛⬛',
      '⬛⬛'
    ])
  })

  test('shows trail guesses in order, green when on the trail', () => {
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

  test('is empty while a trail is not done', () => {
    const game = { type: 'trail', from: { id: 'f' }, to: { id: 't' } }
    expect(round2ShareLines(game, { done: false }, ['x'])).toBe('')
  })
})

describe('round2ShareLines for the new games', () => {
  test('find it: squares by distance', () => {
    const state = {
      done: true,
      metres: 750,
      results: [{ metres: 40 }, { metres: 210 }, { metres: 500 }]
    }
    expect(round2ShareLines({ type: 'findIt' }, state, [])).toBe(
      'Round 2: 750 m off\n🟩🟨⬛'
    )
  })

  test('mystery trail: one square for each guess', () => {
    const game = { type: 'mysteryTrail', lit: ['a', 'b'], count: 2 }
    const state = { done: true, guessCount: 3 }
    expect(round2ShareLines(game, state, ['a', 'x', 'b'])).toBe(
      'Round 2: 3 guesses for 2 runs\n🟩⬛🟩'
    )
  })

  test('order: a row of squares for each part', () => {
    const state = {
      done: true,
      score: 4,
      total: 6,
      parts: [
        { placed: [{ right: true }, { right: false }, { right: true }] },
        { placed: [{ right: true }, { right: true }, { right: false }] }
      ]
    }
    expect(round2ShareLines({ type: 'order' }, state, [])).toBe(
      'Round 2: 4/6 in order\n🟩⬛🟩\n🟩🟩⬛'
    )
  })

  test('higher or lower: a square for each round', () => {
    const state = {
      done: true,
      right: 2,
      total: 3,
      results: [{ right: true }, { right: false }, { right: true }]
    }
    expect(round2ShareLines({ type: 'higherLower' }, state, [])).toBe(
      'Round 2: 2/3 higher or lower\n🟩⬛🟩'
    )
    expect(
      round2ShareLines({ type: 'higherLower' }, { ...state, done: false }, [])
    ).toBe('')
  })

  test('build trail: the length, or gave up', () => {
    const game = { type: 'buildTrail' }
    expect(
      round2ShareLines(
        game,
        { complete: true, metres: 3200, best: { metres: 4100 } },
        []
      )
    ).toBe('Round 2: 3,200 m (best 4,100 m)')
    expect(round2ShareLines(game, { gaveUp: true }, [])).toBe(
      'Round 2: gave up'
    )
  })
})

test('mystery trail: time up shows the runs found', () => {
  const game = { type: 'mysteryTrail', lit: ['a', 'b', 'c'], count: 3 }
  const state = { done: false, found: ['a'], guessCount: 2 }
  expect(round2ShareLines(game, state, ['a', 'x'])).toBe(
    'Round 2: 1/3 runs, 2 guesses\n🟩⬛'
  )
})

test('groups share text has a row of difficulty squares for each try', () => {
  const game = { type: 'groups', groupCount: 4 }
  const state = {
    done: true,
    won: true,
    mistakes: 1,
    scoredFound: 4,
    tries: [
      [0, 0, 0, 1],
      [0, 0, 0, 0],
      [3, 3, 3, 3],
      [1, 1, 1, 1],
      [2, 2, 2, 2]
    ]
  }
  expect(round2ShareLines(game, state, [])).toBe(
    'Round 2: all 4 groups, 1 mistake\n🟩🟩🟩🟦\n🟩🟩🟩🟩\n🟪🟪🟪🟪\n🟦🟦🟦🟦\n⬛⬛⬛⬛'
  )
  expect(round2ShareLines(game, { ...state, done: false }, [])).toBe('')
  expect(
    round2ShareLines(
      game,
      { ...state, won: false, scoredFound: 1, tries: [[2, 2, 3, 3]] },
      []
    )
  ).toBe('Round 2: 1/4 groups\n⬛⬛🟪🟪')
})

test('crossword share text: the time when solved, else the words right', () => {
  const game = { type: 'crossword' }
  expect(round2ShareLines(game, { done: true, won: true }, [], 222)).toBe(
    'Round 2: crossword in 3:42'
  )
  expect(
    round2ShareLines(game, { done: true, won: false, wordsRight: 8, total: 10 })
  ).toBe('Round 2: gave up, 8/10 words')
  expect(round2ShareLines(game, { done: false, won: false })).toBe('')
})
