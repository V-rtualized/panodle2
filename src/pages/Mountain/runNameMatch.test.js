import { matchRunName, searchRunNames } from './runNameMatch'

const runs = [
  { id: 'sun-s-out', name: "Sun's Out", difficulty: 'Blue' },
  { id: 'sundog', name: 'Sundog', difficulty: 'Blue' },
  { id: 'sunburst', name: 'Sunburst', difficulty: 'Blue' },
  { id: 'devil-s-drop', name: "Devil's Drop", difficulty: 'Double Black' },
  { id: 'schober-s-green', name: "Schober's", difficulty: 'Green' },
  { id: 'schober-s-blue', name: "Schober's", difficulty: 'Blue' },
  { id: 'champagne-surf', name: 'Champagne Surf', difficulty: 'Blue' },
  { id: 'mocha', name: 'Mocha', difficulty: 'Double Black' }
]
const ids = (found) => found.map((run) => run.id)

test('the start of a name does not match', () => {
  expect(matchRunName(runs, 'Sun')).toEqual([])
  expect(matchRunName(runs, 'Champagne')).toEqual([])
})

test('capitals, spaces and punctuation do not count', () => {
  expect(ids(matchRunName(runs, 'devils drop'))).toEqual(['devil-s-drop'])
  expect(ids(matchRunName(runs, 'SUNS OUT'))).toEqual(['sun-s-out'])
})

test('a small error is allowed only in longer names', () => {
  expect(ids(matchRunName(runs, 'Sundgo'))).toEqual([])
  expect(ids(matchRunName(runs, 'Sundogg'))).toEqual(['sundog'])
  expect(ids(matchRunName(runs, 'Champane Srf'))).toEqual(['champagne-surf'])
  expect(matchRunName(runs, 'Moca')).toEqual([])
})

test('two names equally close give no match', () => {
  const withSunfog = [...runs, { id: 'sunfog', name: 'Sunfog' }]
  expect(matchRunName(withSunfog, 'Sunxog')).toEqual([])
})

test('runs that share a name come back together', () => {
  expect(ids(matchRunName(runs, 'schobers'))).toEqual([
    'schober-s-green',
    'schober-s-blue'
  ])
})

test('suggestions list names that contain the text', () => {
  expect(ids(searchRunNames(runs, 'sun'))).toEqual([
    'sun-s-out',
    'sunburst',
    'sundog'
  ])
})
