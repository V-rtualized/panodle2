import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { Round1Result } from './Round1'

test('a loss names the day’s run once it has come', () => {
  const text = (props) =>
    renderToStaticMarkup(<Round1Result guessCount={10} {...props} />)
  expect(text({ won: false })).toContain('Out of guesses.')
  expect(text({ won: false })).not.toContain('It was')
  expect(text({ won: false, answer: { name: 'Ridgeback' } })).toContain(
    'Out of guesses. It was Ridgeback.'
  )
})

test('a win reads as before', () => {
  const html = renderToStaticMarkup(
    <Round1Result won guessCount={3} answer={{ name: 'Ridgeback' }} />
  )
  expect(html).toContain('Found in 3 guesses!')
  expect(html).not.toContain('Ridgeback')
})
