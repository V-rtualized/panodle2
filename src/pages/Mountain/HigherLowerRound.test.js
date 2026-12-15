import React, { act } from 'react'
import { createRoot } from 'react-dom/client'
import { renderToStaticMarkup } from 'react-dom/server'
import HigherLowerRound, {
  HigherLowerSummary,
  nextOrder,
  REVEAL_MS,
  SLIDE_MS
} from './HigherLowerRound'

globalThis.IS_REACT_ACT_ENVIRONMENT = true

const run = (id, name) => ({ id, name, difficulty: 'Blue' })
const alpha = run('a', 'Alpha')
const bravo = run('b', 'Bravo')
const charlie = run('c', 'Charlie')
const delta = run('d', 'Delta')
const shown = (number, question, runs) => ({
  number,
  question,
  gapText: 'about 20% apart',
  runs
})
const game = {
  type: 'higherLower',
  rounds: 3,
  first: shown(1, 'Which run is longer?', [alpha, bravo])
}
const played = (round, values, unit, picked, winner) => ({
  ...round,
  runs: round.runs.map((one, i) => ({ ...one, value: values[i] })),
  unit,
  picked,
  winner,
  right: picked === winner
})
const round2Of = shown(2, 'Which run is steeper at its steepest?', [
  alpha,
  charlie
])
const round3Of = shown(3, 'Which run ends lower down?', [charlie, delta])
const result1 = played(game.first, [1200, 1000], 'm', 'a', 'a')
const result2 = played(round2Of, [20, 22], '°', 'a', 'c')
const result3 = played(round3Of, [1400, 1470], 'm', 'd', 'c')
const noGuess = () => {}

test('higher or lower: round 1 shows its question and two runs, no gap text', () => {
  const html = renderToStaticMarkup(
    <HigherLowerRound
      game={game}
      round2={{ guesses: [], state: null, guess: noGuess }}
    />
  )
  expect(html).toContain('Which run is longer?')
  expect(html).not.toContain('apart')
  expect(html).not.toContain('stays')
  expect(html.match(/<button/g)).toHaveLength(2)
  expect(html).toContain('Alpha')
  expect(html).toContain('Bravo')
})

test('higher or lower: a pick being checked locks both runs', () => {
  const html = renderToStaticMarkup(
    <HigherLowerRound
      game={game}
      round2={{ guesses: ['a'], state: null, guess: noGuess }}
    />
  )
  expect(html.match(/<button[^>]*disabled/g)).toHaveLength(2)
  expect(html).toContain('Your pick')
})

test('higher or lower: the right run stays in its place, the new run takes the other', () => {
  expect(nextOrder([alpha, bravo], 'a', [alpha, charlie])).toEqual([
    alpha,
    charlie
  ])
  expect(nextOrder([alpha, bravo], 'b', [bravo, charlie])).toEqual([
    charlie,
    bravo
  ])
})

test('higher or lower: shows each answer, swaps in the next run, then the score', () => {
  jest.useFakeTimers()
  const container = document.createElement('div')
  const root = createRoot(container)
  const picks = []
  let finished = 0
  const onFinished = () => {
    finished += 1
  }
  const draw = (guesses, state) =>
    act(() =>
      root.render(
        <HigherLowerRound
          game={game}
          round2={{ guesses, state, guess: (id) => picks.push(id) }}
          onFinished={onFinished}
        />
      )
    )
  const names = () =>
    [...container.querySelectorAll('button')].map((button) =>
      button.textContent.replace('Your pick', '')
    )

  draw([], null)
  act(() => container.querySelector('button').click())
  expect(picks).toEqual(['a'])

  // The answer comes back: both values show, the pick counts.
  draw(['a'], {
    results: [result1],
    next: round2Of,
    right: 1,
    total: 3,
    done: false
  })
  expect(container.textContent).toContain('1,200 m')
  expect(container.textContent).toContain('1,000 m')
  expect(container.textContent).toContain('1/3')

  // Bravo slides out, Charlie slides into its place; Alpha stays first.
  act(() => jest.advanceTimersByTime(REVEAL_MS))
  act(() => jest.advanceTimersByTime(SLIDE_MS))
  expect(container.textContent).toContain('Which run is steeper')
  expect(names()).toEqual(['Alpha', 'Charlie'])
  expect(container.textContent).not.toContain('1,200 m')

  // A wrong pick: Charlie was right and stays; Delta takes Alpha's place.
  draw(['a', 'a'], {
    results: [result1, result2],
    next: round3Of,
    right: 1,
    total: 3,
    done: false
  })
  expect(container.textContent).toContain('22°')
  act(() => jest.advanceTimersByTime(REVEAL_MS))
  act(() => jest.advanceTimersByTime(SLIDE_MS))
  expect(names()).toEqual(['Delta', 'Charlie'])

  // The last answer, then the score, then onFinished.
  const done = {
    results: [result1, result2, result3],
    next: null,
    right: 1,
    total: 3,
    done: true
  }
  draw(['a', 'a', 'd'], done)
  expect(container.textContent).toContain('1,470 m')
  expect(finished).toBe(0)
  act(() => jest.advanceTimersByTime(REVEAL_MS))
  expect(container.textContent).toContain('You got 1 of 3 right.')
  expect(finished).toBe(1)

  act(() => root.unmount())
  jest.useRealTimers()
})

test('higher or lower: a finished game opens on the score', () => {
  const html = renderToStaticMarkup(
    <HigherLowerRound
      game={game}
      round2={{
        guesses: ['a', 'a', 'd'],
        state: {
          results: [result1, result2, result3],
          next: null,
          right: 1,
          total: 3,
          done: true
        },
        guess: noGuess
      }}
    />
  )
  expect(html).toContain('You got 1 of 3 right.')
  expect(html).not.toContain('<button')
})

test('higher or lower: the summary lists every round with picks and values', () => {
  const html = renderToStaticMarkup(
    <HigherLowerSummary
      state={{ results: [result1, result2, result3], done: true }}
    />
  )
  expect(html).toContain('Round 1: Which run is longer?')
  expect(html).toContain('Round 3: Which run ends lower down?')
  expect(html).toContain('1,200 m')
  expect(html).toContain('22°')
  expect(html.match(/\(your pick\)/g)).toHaveLength(3)
})
