import { formatDate } from './dateUtils'

/**
 * Get emoji for a single stat comparison
 */
const getStatEmoji = (statValue) => {
  switch (statValue) {
    case 'correct':
      return '🟩'
    case 'incorrect':
      return '⬛'
    case 'partial':
      return '🟨'
    case 'higher':
      return '🔼'
    case 'lower':
      return '🔽'
    default:
      return '⬛'
  }
}

// Hints of the original game, in column order.
const CLASSIC_HINT_KEYS = [
  'lift',
  'zone',
  'difficulty',
  'category',
  'length',
  'starting_elevation',
  'ending_elevation'
]

/**
 * Convert a single guess to a row of emojis
 */
const getGuessRow = (comparison, hintKeys) => {
  if (!comparison) return '⬜'.repeat(hintKeys.length)
  return hintKeys.map((key) => getStatEmoji(comparison[key])).join('')
}

/**
 * Generate Wordle-style share text with stat grid
 */
export const generateShareText = (
  won,
  guessCount,
  maxGuesses,
  guesses,
  date,
  usedMap = false,
  hintKeys = CLASSIC_HINT_KEYS,
  extraLines = []
) => {
  const dateFormatted = formatDate(date)
  const result = won ? guessCount : 'X'
  const mapSuffix = usedMap ? ' (with map)' : ''

  // Build emoji grid - each row is a guess, each column is a stat
  const emojiGrid = guesses
    .slice()
    .reverse() // Reverse to show oldest to newest
    .map((guess) => getGuessRow(guess.comparison, hintKeys))
    .join('\n')

  return `Panodle ${dateFormatted}
${result}/${maxGuesses}${mapSuffix}

${emojiGrid}
${extraLines.map((line) => `\n${line}`).join('')}
https://panodle.virtualized.dev`
}

// Squares on one line of the round 2 share text.
const SQUARES_PER_LINE = 10

const squareLines = (squares) => {
  const lines = []
  for (let i = 0; i < squares.length; i += SQUARES_PER_LINE) {
    lines.push(squares.slice(i, i + SQUARES_PER_LINE).join(''))
  }
  return lines.join('\n')
}

// "Find it" squares: how close each pin was to its run.
const CLOSE_METRES = 100
const NEAR_METRES = 300

const metresText = (metres) => `${metres.toLocaleString('en-US')} m`
const plural = (count, one, many) => `${count} ${count === 1 ? one : many}`

/**
 * The round 2 part of the share text: a result line and a row of squares.
 *   nameAll: green for each run found, black for each run missed.
 *   trail: one square for each guess, in guess order, green when the run is
 *     on the finished trail, black when it is not.
 *   mysteryTrail: one square for each guess, green when the run is on the
 *     trail, black when it is not (also when the time ran out).
 *   findIt: one square for each run: green within 100 m, yellow within
 *     300 m, black further.
 *   order: one square for each place, green when the run is right.
 *   higherLower: one square for each round, green when the pick is right.
 *   buildTrail: the length only, no squares.
 *   crossword: the time when solved (seconds), else the words right; no
 *     squares.
 * Empty while the round is not over.
 */
// Group squares by difficulty: Green, Blue, Black, Double Black.
const GROUP_SQUARES = ['🟩', '🟦', '⬛', '🟪']

const clockText = (seconds) =>
  `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`

export const round2ShareLines = (game, state, guesses, seconds = 0) => {
  if (!game || !state) return ''
  const lines = (title, squares = []) =>
    squares.length > 0 ? `${title}\n${squareLines(squares)}` : title
  switch (game.type) {
    case 'trail': {
      if (!state.done) return ''
      const onTrail = new Set(state.trail.map((run) => run.id))
      const named = guesses.filter(
        (id) => id !== game.from.id && id !== game.to.id
      )
      return lines(
        `Round 2: ${plural(state.guessCount, 'guess', 'guesses')} (best ${state.par})`,
        named.map((id) => (onTrail.has(id) ? '🟩' : '⬛'))
      )
    }
    case 'nameAll': {
      const found = state.found.length
      return lines(`Round 2: ${found}/${game.total} runs`, [
        ...Array(found).fill('🟩'),
        ...Array(Math.max(0, game.total - found)).fill('⬛')
      ])
    }
    case 'mysteryTrail': {
      const onTrail = new Set(game.lit)
      const title = state.done
        ? `Round 2: ${plural(state.guessCount, 'guess', 'guesses')} for ${game.count} runs`
        : `Round 2: ${state.found.length}/${game.count} runs, ${plural(state.guessCount, 'guess', 'guesses')}`
      return lines(
        title,
        guesses.map((id) => (onTrail.has(id) ? '🟩' : '⬛'))
      )
    }
    case 'findIt': {
      if (!state.done) return ''
      return lines(
        `Round 2: ${metresText(state.metres)} off`,
        state.results.map(({ metres }) =>
          metres <= CLOSE_METRES ? '🟩' : metres <= NEAR_METRES ? '🟨' : '⬛'
        )
      )
    }
    case 'order': {
      if (!state.done) return ''
      // One row of squares for each part.
      return [
        `Round 2: ${state.score}/${state.total} in order`,
        ...state.parts.map((part) =>
          part.placed.map((entry) => (entry.right ? '🟩' : '⬛')).join('')
        )
      ].join('\n')
    }
    case 'higherLower': {
      if (!state.done) return ''
      return lines(
        `Round 2: ${state.right}/${state.total} higher or lower`,
        state.results.map((result) => (result.right ? '🟩' : '⬛'))
      )
    }
    case 'groups': {
      if (!state.done) return ''
      const mistakes = plural(state.mistakes, 'mistake', 'mistakes')
      const title = state.won
        ? `Round 2: all ${game.groupCount} groups, ${mistakes}`
        : `Round 2: ${state.scoredFound}/${game.groupCount} groups`
      // One row for each try, a square for each run's group.
      const rows = state.tries.map((groups) =>
        groups.map((group) => GROUP_SQUARES[group]).join('')
      )
      return [title, ...rows].join('\n')
    }
    case 'crossword':
      if (!state.done) return ''
      return state.won
        ? `Round 2: crossword in ${clockText(seconds)}`
        : `Round 2: gave up, ${state.wordsRight}/${state.total} words`
    case 'buildTrail': {
      if (state.gaveUp) return 'Round 2: gave up'
      if (!state.complete) return ''
      return `Round 2: ${metresText(state.metres)} (best ${metresText(state.best.metres)})`
    }
    default:
      return ''
  }
}

/**
 * Share text for the mountain game: round 1 as a grid of hint squares (one
 * row for each guess), then round 2 when there is one.
 */
export const generateMountainShareText = ({
  won,
  guesses,
  maxGuesses,
  date,
  hintKeys,
  round2
}) => {
  const round1Grid = guesses
    .slice()
    .reverse()
    .map((guess) => getGuessRow(guess.comparison, hintKeys))
    .join('\n')
  const sections = [
    `Panodle ${formatDate(date)}`,
    `Round 1: ${won ? guesses.length : 'X'}/${maxGuesses}\n${round1Grid}`,
    round2,
    'https://panodle.virtualized.dev'
  ]
  return sections.filter(Boolean).join('\n\n')
}
