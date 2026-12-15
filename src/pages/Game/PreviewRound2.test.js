import React, { act } from 'react'
import { createRoot } from 'react-dom/client'
import PreviewRound2 from './PreviewRound2'
import { api } from '../../services/api'

jest.mock('../../services/api', () => ({
  api: {
    getRound2: jest.fn(),
    getAllRuns: jest.fn(),
    checkRound2: jest.fn()
  }
}))

globalThis.IS_REACT_ACT_ENVIRONMENT = true

const run = (id, name) => ({ id, name, difficulty: 'Blue' })
const game = {
  type: 'higherLower',
  rounds: 3,
  subtitle: 'Higher or lower: pick the right run three times',
  first: {
    number: 1,
    question: 'Which run is longer?',
    runs: [run('a', 'Alpha'), run('b', 'Bravo')]
  }
}

const draw = async () => {
  const container = document.createElement('div')
  const root = createRoot(container)
  await act(async () => root.render(<PreviewRound2 date="2026-12-30" />))
  return { container, root }
}

test('preview: sends the key from the address and saves nothing', async () => {
  window.location.hash = '#key=secret-key'
  window.localStorage.clear()
  api.getRound2.mockResolvedValue({ success: true, game })
  api.getAllRuns.mockResolvedValue({ data: [] })
  api.checkRound2.mockResolvedValue({
    success: true,
    results: [],
    next: game.first,
    right: 0,
    total: 3,
    done: false
  })
  const { container, root } = await draw()
  expect(api.getRound2).toHaveBeenCalledWith('2026-12-30', 'secret-key')
  expect(container.textContent).toContain('Which run is longer?')
  await act(async () => container.querySelector('button').click())
  expect(api.checkRound2).toHaveBeenLastCalledWith(
    '2026-12-30',
    ['a'],
    false,
    'secret-key'
  )
  expect(window.localStorage.length).toBe(0)
  act(() => root.unmount())
})

test('preview: a wrong key shows that the link does not work', async () => {
  window.location.hash = '#key=wrong'
  api.getRound2.mockRejectedValue(new Error('not out yet'))
  api.getAllRuns.mockResolvedValue({ data: [] })
  const { container, root } = await draw()
  expect(container.textContent).toContain('This preview link does not work')
  act(() => root.unmount())
})
