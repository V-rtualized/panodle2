const { bestTrailOf, findTrail, isDownhillTrail } = require('./trailRoute')

// A small mountain. Heights in metres; each link says where you leave the
// first run and where you join the next.
//   top    a: 1500, x: 1400
//   a crosses b low down (1200); b's top part leads to c (leaves b at 1350)
//   a ends at d's top (1250); d leads to e at 1100
//   b leads to e at 1050
const tops = { a: 1500, b: 1400, c: 1340, d: 1250, e: 1120, x: 1400 }
const link = (leave, join) => ({ leave, join })
const graph = new Map(
  Object.entries({
    a: { b: link(1200, 1200), d: link(1250, 1250) },
    b: { c: link(1350, 1340), e: link(1050, 1050) },
    c: { e: link(1150, 1110) },
    d: { e: link(1100, 1100) },
    e: {},
    x: { b: link(1390, 1390) }
  }).map(([id, targets]) => [id, new Map(Object.entries(targets))])
)
const topOf = (id) => tops[id]

test('finds the trail with the fewest runs between the ends', () => {
  expect(findTrail(graph, topOf, 'a', 'e')).toEqual(['a', 'b', 'e'])
})

test('never leaves a run above the point where it joined it', () => {
  // a joins b at 1200, so the link b -> c (leaves b at 1350) is uphill.
  expect(findTrail(graph, topOf, 'a', 'c')).toBeNull()
  // From b's top the same link is fine.
  expect(findTrail(graph, topOf, 'x', 'c')).toEqual(['x', 'b', 'c'])
})

test('uses only the allowed runs between the ends', () => {
  const allowed = (id) => id === 'd'
  expect(findTrail(graph, topOf, 'a', 'e', allowed)).toEqual(['a', 'd', 'e'])
  expect(findTrail(graph, topOf, 'a', 'e', () => false)).toBeNull()
})

test('a small height error does not block a link', () => {
  const flat = new Map([
    ['p', new Map([['q', link(1000, 1000)]])],
    ['q', new Map([['r', link(1005, 990)]])],
    ['r', new Map()]
  ])
  expect(findTrail(flat, () => 1100, 'p', 'r')).toEqual(['p', 'q', 'r'])
})

test('a run list is a trail only when each link goes downhill', () => {
  expect(isDownhillTrail(graph, topOf, ['a', 'b', 'e'])).toBe(true)
  expect(isDownhillTrail(graph, topOf, ['x', 'b', 'c', 'e'])).toBe(true)
  // a joins b at 1200; b -> c leaves b at 1350.
  expect(isDownhillTrail(graph, topOf, ['a', 'b', 'c'])).toBe(false)
  // No link d -> b.
  expect(isDownhillTrail(graph, topOf, ['d', 'b'])).toBe(false)
  expect(isDownhillTrail(graph, topOf, ['c'])).toBe(true)
})

test('finds the best trail with a set number of runs', () => {
  const lengths = { a: 500, b: 300, c: 100, d: 900, e: 200, x: 50 }
  const total = (ids) => ids.reduce((sum, id) => sum + lengths[id], 0)
  const longest = bestTrailOf(graph, topOf, {
    runs: 3,
    score: (ids) => total(ids)
  })
  expect(longest).toEqual({ trail: ['a', 'd', 'e'], score: 1600 })
  const shortest = bestTrailOf(graph, topOf, {
    runs: 3,
    score: (ids) => -total(ids)
  })
  expect(shortest.trail).toEqual(['x', 'b', 'c'])
  // A trail must hold a run that passes the rule.
  const withC = bestTrailOf(graph, topOf, {
    runs: 3,
    score: (ids) => total(ids),
    accept: (ids) => ids.includes('c')
  })
  expect(withC.trail).toEqual(['b', 'c', 'e'])
  expect(bestTrailOf(graph, topOf, { runs: 6, score: total })).toBeNull()
})
