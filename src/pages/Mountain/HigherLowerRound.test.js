import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import HigherLowerRound from './HigherLowerRound'

const run = (id, name) => ({ id, name, difficulty: 'Blue' })
const game = {
  type: 'higherLower',
  rounds: 3,
  first: {
    number: 1,
    question: 'Which run is longer?',
    gapText: 'about 20% apart',
    runs: [run('a', 'Alpha'), run('b', 'Bravo')]
  }
}
const noGuess = () => {}

test('higher or lower: round 1 shows its question and two runs to pick', () => {
  const html = renderToStaticMarkup(
    <HigherLowerRound
      game={game}
      round2={{ guesses: [], state: null, guess: noGuess }}
    />
  )
  expect(html).toContain('Which run is longer?')
  expect(html).toContain('about 20% apart')
  expect(html.match(/<button/g)).toHaveLength(2)
  expect(html).toContain('Alpha')
  expect(html).toContain('Bravo')
})

test('higher or lower: a pick being checked disables the buttons', () => {
  const html = renderToStaticMarkup(
    <HigherLowerRound
      game={game}
      round2={{ guesses: ['a'], state: null, guess: noGuess }}
    />
  )
  expect(html.match(/<button[^>]*disabled/g)).toHaveLength(2)
})

test('higher or lower: picked rounds show values; the score shows when done', () => {
  const results = [1, 2, 3].map((number) => ({
    number,
    question: `Question ${number}?`,
    runs: [
      { ...run(`a${number}`, `Alpha ${number}`), value: 1200 },
      { ...run(`b${number}`, `Bravo ${number}`), value: 30 }
    ],
    unit: ['m', '°', 'year'][number - 1],
    picked: `a${number}`,
    winner: number === 3 ? `b${number}` : `a${number}`,
    right: number !== 3
  }))
  const html = renderToStaticMarkup(
    <HigherLowerRound
      game={game}
      round2={{
        guesses: ['a1', 'a2', 'a3'],
        state: { results, next: null, right: 2, total: 3, done: true },
        guess: noGuess
      }}
    />
  )
  expect(html).toContain('You got 2 of 3 right.')
  expect(html).toContain('1,200 m')
  expect(html).toContain('30°')
  expect(html).toContain('>1200<')
  expect(html).toContain('(your pick)')
  expect(html).not.toContain('<button')
})
