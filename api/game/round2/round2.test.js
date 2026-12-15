process.env.ROUND2_SCHEDULE_FILE = 'api/data/round2-samples.json'
const { checkRound2, scoreRound2, listRound2 } = require('.')
const { averageGap } = require('./mountain')
const { runs } = require('../../data/osm-runs.json')

const FIND_IT = '2026-12-09'
const MYSTERY = '2026-12-10'
const LONGEST_WITH_GLADES = '2026-12-11'
const ORDER = '2026-12-13'

test('find it: the right run is 0 m off, and the total adds up', () => {
  const guesses = ['roy-s-run', 'sun-bowl-trail', 'roy-s-run']
  const state = checkRound2(FIND_IT, guesses)
  expect(state.results.map((result) => result.metres)).toEqual([
    0,
    0,
    state.results[2].metres
  ])
  expect(state.results[2].metres).toBeGreaterThan(0)
  expect(state.results[2].picked.id).toBe('roy-s-run')
  expect(state.done).toBe(true)
  expect(scoreRound2(FIND_IT, guesses)).toEqual({
    rankPrimary: state.results[2].metres,
    result: { metres: state.results[2].metres }
  })
})

test('find it: only the right run is 0 m off; touching runs are not', () => {
  expect(averageGap('roy-s-run', 'roy-s-run')).toBe(0)
  // Schober's Glade leads into Schober's Dream, so their lines meet.
  const touching = averageGap('schober-s-glade', 'schober-s-dream')
  expect(touching).toBeGreaterThan(100)
  // The same both ways, and far runs score more than touching ones.
  expect(averageGap('schober-s-dream', 'schober-s-glade')).toBe(touching)
  expect(averageGap('roy-s-run', 'sun-bowl-trail')).toBeGreaterThan(touching)
})

test('find it: not done until every run has a pick', () => {
  expect(checkRound2(FIND_IT, ['roy-s-run']).done).toBe(false)
  expect(scoreRound2(FIND_IT, ['roy-s-run'])).toBeNull()
})

test('mystery trail: every name counts as a guess', () => {
  const guesses = ['draino', 'chute', 'stump-farm', 'sunseeker', 'lower-bowl']
  expect(checkRound2(MYSTERY, guesses.slice(0, 2))).toMatchObject({
    found: ['draino'],
    guessCount: 2,
    done: false
  })
  expect(checkRound2(MYSTERY, guesses).done).toBe(true)
  expect(scoreRound2(MYSTERY, guesses).result).toEqual({
    found: 4,
    runs: 4,
    guesses: 5
  })
})

test('mystery trail: when time is up, more runs found ranks higher', () => {
  const twoInSix = ['draino', 'chute', 'x', 'stump-farm', 'easy-out', 'b']
  const oneInOne = ['draino']
  const allInNine = [...twoInSix, 'sunseeker', 'lower-bowl']
  const rank = (guesses) => scoreRound2(MYSTERY, guesses).rankPrimary
  expect(rank(twoInSix)).toBeLessThan(rank(oneInOne))
  expect(rank(allInNine)).toBeLessThan(rank(twoInSix))
  expect(checkRound2(MYSTERY, oneInOne, true).trail).toHaveLength(4)
})

test('build trail: a run that does not join an end is not added', () => {
  const state = checkRound2(LONGEST_WITH_GLADES, ['schober-s-dream', 'chute'])
  expect(state.trail.map((run) => run.id)).toEqual(['schober-s-dream'])
  expect(state.rejected.run.id).toBe('chute')
})

test('build trail: runs join at the top or the bottom', () => {
  const state = checkRound2(LONGEST_WITH_GLADES, [
    'schober-s-dream',
    'sun-bowl-trail',
    'schober-s-glade'
  ])
  expect(state.trail.map((run) => run.id)).toEqual([
    'schober-s-glade',
    'schober-s-dream',
    'sun-bowl-trail'
  ])
  expect(state.complete).toBe(true)
  expect(state.rejected).toBeNull()
})

test('build trail: the last run must meet the rule', () => {
  // Schober's Dream and Sun Bowl Trail are not Glades; a third run that is
  // not Glades cannot finish the trail.
  const state = checkRound2(LONGEST_WITH_GLADES, [
    'schober-s-dream',
    'sun-bowl-trail'
  ])
  expect(state.complete).toBe(false)
  const finishers = runs
    .map((run) => run.id)
    .filter((id) => {
      const next = checkRound2(LONGEST_WITH_GLADES, [
        'schober-s-dream',
        'sun-bowl-trail',
        id
      ])
      return next.complete
    })
  finishers.forEach((id) =>
    expect(runs.find((run) => run.id === id).terrain).toBe('Glades')
  )
})

test('build trail: giving up ranks below every finished trail', () => {
  expect(scoreRound2(LONGEST_WITH_GLADES, ['schober-s-dream'])).toEqual({
    rankPrimary: 1000000000,
    result: { gaveUp: true }
  })
})

test('order: two parts, the same runs sorted two ways', () => {
  const byLength = [
    'taynton-trail',
    'roy-s-run',
    'picture-perfect',
    'sunshine',
    'chute'
  ]
  const bySteepness = [
    'picture-perfect',
    'roy-s-run',
    'sunshine',
    'chute',
    'taynton-trail'
  ]
  const half = checkRound2(ORDER, [byLength])
  expect(half.done).toBe(false)
  expect(half.parts).toHaveLength(1)
  expect(half.parts[0].score).toBe(5)
  expect(scoreRound2(ORDER, [byLength])).toBeNull()

  expect(scoreRound2(ORDER, [byLength, bySteepness]).result).toEqual({
    found: 10,
    total: 10
  })
  const swapped = ['roy-s-run', 'picture-perfect', ...bySteepness.slice(2)]
  expect(scoreRound2(ORDER, [byLength, swapped]).result).toEqual({
    found: 8,
    total: 10
  })
  // A part that is not every run once does not count.
  expect(checkRound2(ORDER, [byLength.slice(0, 4)]).parts).toEqual([])
})

test('order: runs that tie may go in either order', () => {
  const { prepare, check } = require('./order')
  // Elmo and Trigger are both 42 degrees at their steepest.
  const game = prepare('2099-01-01', {
    runs: ['cafe', 'orca', 'elmo', 'trigger'],
    by: 'steepness'
  })
  const scoreOf = (order) => check(game, [order]).score
  expect(scoreOf(['elmo', 'trigger', 'orca', 'cafe'])).toBe(4)
  expect(scoreOf(['trigger', 'elmo', 'orca', 'cafe'])).toBe(4)
  expect(scoreOf(['orca', 'trigger', 'elmo', 'cafe'])).toBe(2)
})

test('order: by year puts the oldest first and shows the plain year', () => {
  const { prepare, check } = require('./order')
  const game = prepare('2099-01-01', {
    runs: ['heli-high', 'skyline', 'top-of-the-world'],
    by: 'year'
  })
  expect(game.description.subtitle).toBe(
    'Put these runs in order: oldest first'
  )
  const state = check(game, [['skyline', 'top-of-the-world', 'heli-high']])
  expect(state.score).toBe(3)
  expect(state.parts[0].answer.map((entry) => entry.value)).toEqual([
    '1975',
    '1990',
    '2001'
  ])
})

test('order: a run with no year cannot be sorted by year', () => {
  const { prepare } = require('./order')
  expect(() =>
    prepare('2099-01-01', { runs: ['elkhorn', 'skyline', 'chute'], by: 'year' })
  ).toThrow(/no year/)
})

const GROUPS = '2026-12-14'
const SUN = ['sunshine', 'sunset', 'sunna', 'sundog']
const CAT = ['taynton-trail', 'getmedown', 'village-way', 'laresser-lane']
const GLADES = ['alive-glades', 'cliff-glades', 'hideaway', 'secret-forest']
const TAYNTON = ['b-1st', 'devil-s-drop', 'heli-face', 'kinbasket']

test('groups: a found group shows its label and difficulty', () => {
  const state = checkRound2(GROUPS, [[...CAT].reverse()])
  expect(state.done).toBe(false)
  expect(state.mistakes).toBe(0)
  expect(state.solved).toHaveLength(1)
  expect(state.solved[0].label).toBe('Cat Tracks')
  expect(state.solved[0].difficulty).toBe(1)
  expect(state.tries).toBeUndefined()
  expect(state.unsolved).toBeUndefined()
})

test('groups: three of one group is one away; repeats do not count', () => {
  const nearly = [...SUN.slice(0, 3), 'hideaway']
  const state = checkRound2(GROUPS, [nearly, [...nearly].reverse()])
  expect(state.mistakes).toBe(1)
  expect(state.oneAway).toBe(true)
  const next = checkRound2(GROUPS, [
    nearly,
    [...SUN.slice(0, 2), ...CAT.slice(0, 2)]
  ])
  expect(next.oneAway).toBe(false)
  expect(next.mistakes).toBe(2)
})

test('groups: bad tries are ignored', () => {
  const state = checkRound2(GROUPS, [
    SUN.slice(0, 3),
    [...SUN.slice(0, 3), 'sunshine'],
    [...SUN.slice(0, 3), 'roy-s-run'],
    'sunshine'
  ])
  expect(state.seenCount).toBe(0)
})

// Six different wrong tries, with no run from the Sun group: two Cat
// Tracks, a Glade and a Taynton run each time.
const SIX_WRONG = [0, 1, 2, 3, 4, 5].map((n) => [
  CAT[n % 4],
  CAT[(n + 1) % 4],
  GLADES[Math.floor(n / 2) % 4],
  TAYNTON[n % 3]
])

test('groups: six mistakes fix the score; the game goes on, unscored', () => {
  const state = checkRound2(GROUPS, [SUN, ...SIX_WRONG])
  expect(state.outOfMistakes).toBe(true)
  expect(state.done).toBe(false)
  expect(state.mistakes).toBe(6)
  expect(state.unsolved).toBeUndefined()
  const score = scoreRound2(GROUPS, [SUN, ...SIX_WRONG])
  expect(score.result).toEqual({ found: 1, total: 4, mistakes: 6 })

  // Keep going: a group found now is unscored, and the score stays.
  const more = [
    SUN,
    ...SIX_WRONG,
    CAT,
    [GLADES[0], GLADES[1], GLADES[2], TAYNTON[0]]
  ]
  const later = checkRound2(GROUPS, more)
  expect(later.solved.map((group) => Boolean(group.unscored))).toEqual([
    false,
    true
  ])
  expect(later.mistakes).toBe(6)
  expect(later.oneAway).toBe(true)
  expect(scoreRound2(GROUPS, more).result).toEqual(score.result)

  // Finding every group ends the game; the share rows are the scored tries.
  const all = [...more, GLADES, TAYNTON]
  const end = checkRound2(GROUPS, all)
  expect(end.done).toBe(true)
  expect(end.won).toBe(false)
  expect(end.tries).toHaveLength(7)
  expect(end.unsolved).toEqual([])
  expect(scoreRound2(GROUPS, all).result).toEqual(score.result)
})

test('groups: asking for the answers ends the game and shows every group', () => {
  const state = checkRound2(GROUPS, [SUN, ...SIX_WRONG], true)
  expect(state.done).toBe(true)
  expect(state.unsolved.map((group) => group.label)).toEqual([
    'Cat Tracks',
    'Glades',
    'Taynton Bowl Double Blacks'
  ])
})

test('groups: no score before the score is fixed', () => {
  expect(scoreRound2(GROUPS, [SUN, SIX_WRONG[0]])).toBeNull()
})

const W = SIX_WRONG

test('groups: hints unlock at 4, 2 and 1 mistakes left, easiest group first', () => {
  const one = checkRound2(GROUPS, [W[0], 'hint'])
  expect(one.hints).toEqual([])
  expect(one.hintsToUse).toBe(0)
  expect(one.mistakesToNextHint).toBe(1)

  // 2 mistakes: 4 left, the first hint.
  const two = checkRound2(GROUPS, [W[0], W[1]])
  expect(two.hintsToUse).toBe(1)
  expect(two.mistakesToNextHint).toBe(2)
  const used = checkRound2(GROUPS, [W[0], W[1], 'hint'])
  expect(used.hints).toEqual([
    { difficulty: 0, hint: 'Names that start with "Sun"' }
  ])
  expect(used.hintsToUse).toBe(0)

  // 4 mistakes: the second; 5 (the last mistake left): the third.
  const four = checkRound2(GROUPS, [W[0], W[1], 'hint', W[2], W[3]])
  expect(four.hintsToUse).toBe(1)
  expect(four.mistakesToNextHint).toBe(1)
  const five = checkRound2(GROUPS, [W[0], W[1], 'hint', W[2], W[3], W[4]])
  expect(five.mistakesLeft).toBe(1)
  expect(five.hintsToUse).toBe(2)
  expect(five.mistakesToNextHint).toBeNull()
  const all = checkRound2(GROUPS, [
    ...[W[0], W[1], W[2], W[3], W[4]],
    'hint',
    'hint',
    'hint',
    'hint'
  ])
  expect(all.hints.map((hint) => hint.difficulty)).toEqual([0, 1, 2])

  // Green found already: the first hint is for Blue.
  const blue = checkRound2(GROUPS, [SUN, W[0], W[1], 'hint'])
  expect(blue.hints.map((hint) => hint.difficulty)).toEqual([1])
})

test('groups: a colour is hinted once; a found hinted group is passed over', () => {
  const state = checkRound2(GROUPS, [
    W[0],
    W[1],
    'hint',
    'hint',
    W[2],
    W[3],
    SUN,
    'hint'
  ])
  expect(state.hints.map((hint) => hint.difficulty)).toEqual([0, 1])
  expect(state.hintsToUse).toBe(0)
  // A "hint" with none to use is skipped for good.
  const early = checkRound2(GROUPS, ['hint', W[0], W[1]])
  expect(early.hints).toEqual([])
  expect(early.hintsToUse).toBe(1)
})

test('groups: no more than 3 hints, nor more than groups left; none once done', () => {
  // Out of mistakes, keep going: the wrong tries after give no more hints.
  const out = checkRound2(GROUPS, [
    ...W,
    [CAT[0], CAT[1], SUN[0], SUN[1]],
    [CAT[0], CAT[2], SUN[0], SUN[1]]
  ])
  expect(out.hintsToUse).toBe(3)
  expect(out.mistakesToNextHint).toBeNull()

  // Two groups left at 1 mistake left: two to use, not three.
  const mixes = [
    [0, 1, 0, 1],
    [0, 2, 0, 1],
    [0, 1, 0, 2],
    [1, 2, 2, 3],
    [0, 3, 1, 3]
  ].map(([a, b, c, d]) => [SUN[a], SUN[b], CAT[c], CAT[d]])
  const state = checkRound2(GROUPS, [TAYNTON, GLADES, ...mixes])
  expect(state.mistakesLeft).toBe(1)
  expect(state.hintsToUse).toBe(2)
  const done = checkRound2(GROUPS, [SUN, ...W], true)
  expect(done.hintsToUse).toBe(0)
})

test('groups: hints only below the mistakes allowed', () => {
  const groups = require('./groups')
  const game = groups.prepare('2099-01-01', {
    mistakes: 3,
    groups: [
      { label: 'Sun', runs: SUN },
      { label: 'Cat Tracks', runs: CAT },
      { label: 'Glades', runs: GLADES }
    ]
  })
  const wrong = [SUN[0], SUN[1], CAT[0], CAT[1]]
  expect(groups.check(game, [], false).mistakesToNextHint).toBe(1)
  expect(groups.check(game, [wrong], false).hintsToUse).toBe(1)
})

test('groups: hints do not change the score', () => {
  const plain = scoreRound2(GROUPS, [SUN, ...W])
  const hinted = scoreRound2(GROUPS, [
    SUN,
    W[0],
    W[1],
    'hint',
    W[2],
    W[3],
    'hint',
    W[4],
    'hint',
    W[5]
  ])
  expect(hinted).toEqual(plain)
})

test('groups: a group may have its own hint text', () => {
  const groups = require('./groups')
  const game = groups.prepare('2099-01-01', {
    groups: [
      { label: 'Sun', hint: 'Look up', runs: SUN },
      { label: 'Cat Tracks', runs: CAT }
    ]
  })
  const wrong = [
    [SUN[0], SUN[1], CAT[0], CAT[1]],
    [SUN[0], SUN[2], CAT[0], CAT[1]]
  ]
  const state = groups.check(game, [...wrong, 'hint'], false)
  expect(state.hints).toEqual([{ difficulty: 0, hint: 'Look up' }])
  expect(() =>
    groups.prepare('2099-01-01', {
      groups: [
        { label: 'Sun', hint: ' ', runs: SUN },
        { label: 'Cat Tracks', runs: CAT }
      ]
    })
  ).toThrow(/"hint" must be text/)
})

test('groups: rank by groups found, then mistakes', () => {
  const perfect = scoreRound2(GROUPS, [TAYNTON, SUN, GLADES, CAT])
  expect(perfect.result).toEqual({ found: 4, total: 4, mistakes: 0 })
  const oneMistake = scoreRound2(GROUPS, [
    SIX_WRONG[0],
    TAYNTON,
    SUN,
    GLADES,
    CAT
  ])
  expect(oneMistake.result.mistakes).toBe(1)
  expect(perfect.rankPrimary).toBeLessThan(oneMistake.rankPrimary)
  const lost = scoreRound2(GROUPS, [SUN, ...SIX_WRONG])
  expect(lost.result).toEqual({ found: 1, total: 4, mistakes: 6 })
  expect(oneMistake.rankPrimary).toBeLessThan(lost.rankPrimary)
  const state = checkRound2(GROUPS, [TAYNTON, SUN, GLADES, CAT])
  expect(state.won).toBe(true)
  expect(state.tries).toEqual([
    [3, 3, 3, 3],
    [0, 0, 0, 0],
    [2, 2, 2, 2],
    [1, 1, 1, 1]
  ])
})

test('groups may use a name-only run; no other game can', () => {
  const { prepare } = require('./groups')
  const game = prepare('2099-01-01', {
    groups: [
      {
        label: 'Birds',
        runs: ['sunbird', 'eagle-glide', 'little-dipper', 'whiskey-jack']
      },
      { label: 'Sun', runs: ['sunshine', 'sunset', 'sunna', 'sundog'] }
    ]
  })
  const sunbird = game.description.runs.find((run) => run.id === 'sunbird')
  expect(sunbird).toEqual({ id: 'sunbird', name: 'Sunbird', difficulty: null })
  const { checkRunIds } = require('./mountain')
  expect(() => checkRunIds('2099-01-01', ['sunbird'])).toThrow(/unknown run id/)
})

test('name-only runs are never in the main run list', () => {
  const { runs, nameOnlyRuns } = require('../../data/osm-runs.json')
  const ids = new Set(runs.map((run) => run.id))
  expect(nameOnlyRuns.map((run) => run.id)).toContain('sunbird')
  nameOnlyRuns.forEach((run) => expect(ids.has(run.id)).toBe(false))
})

test('the list: each date and its game type, newest first, only dates that are out', () => {
  const list = listRound2((date) => date <= '2026-12-11')
  expect(list).toEqual([
    { date: '2026-12-11', type: 'buildTrail' },
    { date: '2026-12-10', type: 'mysteryTrail' },
    { date: FIND_IT, type: 'findIt' },
    { date: CROSSWORD, type: 'crossword' }
  ])
})

const CROSSWORD = '2026-12-06'

/** The crossword's answer, with the letters of some words blanked out. */
const crosswordGrid = (blankLabels = []) => {
  const game = require('.').round2ForDate(CROSSWORD)
  const answer = checkRound2(CROSSWORD, [], true).answer.split('')
  game.words
    .filter((word) => blankLabels.includes(word.label))
    .forEach((word) => word.cells.forEach((cell) => (answer[cell] = '.')))
  return answer.join('')
}

test('crossword: the description has the grid but no letters', () => {
  const game = require('.').round2ForDate(CROSSWORD)
  expect(JSON.stringify(game)).not.toMatch(/SUNBIRD|BOOMERANG/)
  expect(game.words.find((word) => word.star)).toMatchObject({
    label: '★',
    dir: 'down',
    clue: 'A lift'
  })
  // Secret Forest starts in the star's cell and keeps its number.
  expect(game.words.find((word) => word.label === '5').dir).toBe('across')
})

test('crossword: a full right grid wins; the answer stays hidden before', () => {
  const almost = crosswordGrid(['9'])
  expect(checkRound2(CROSSWORD, [almost])).toEqual({ done: false, won: false })
  const state = checkRound2(CROSSWORD, [almost, crosswordGrid()])
  expect(state).toMatchObject({ done: true, won: true, wordsRight: 10 })
  expect(scoreRound2(CROSSWORD, [crosswordGrid()])).toEqual({
    rankPrimary: 0,
    result: { words: 10, total: 10, solved: true }
  })
})

test('crossword: giving up scores the words right in the last grid', () => {
  // Blanking 7 across also breaks 3 down, which shares its S.
  const grid = crosswordGrid(['7'])
  const state = checkRound2(CROSSWORD, [grid], true)
  expect(state).toMatchObject({ done: true, gaveUp: true, wordsRight: 8 })
  expect(scoreRound2(CROSSWORD, [grid])).toEqual({
    rankPrimary: 992,
    result: { words: 8, total: 10, solved: false }
  })
  expect(scoreRound2(CROSSWORD, ['bad', 42]).result.words).toBe(0)
})

test('name all: a rule may list values, and zones may be left out', () => {
  const { prepare } = require('./nameAll')
  const game = prepare('2099-01-01', {
    difficulty: ['Black', 'Double Black'],
    exceptZones: ['Summit', 'Taynton Bowl', 'Extreme Dream Zone'],
    seconds: 240
  })
  expect(game.description.total).toBe(16)
  expect(game.answerIds.has('surf')).toBe(true)
  expect(game.answerIds.has('stash')).toBe(false)
  expect(game.description.subtitle).toBe(
    'Name all the runs that are Black or Double Black, outside Summit, Taynton Bowl and Extreme Dream Zone in 4:00'
  )
  expect(() =>
    prepare('2099-01-01', { zone: 'Sun Bowl', exceptZones: ['Mars'] })
  ).toThrow(/no runs in "Mars"/)
})
