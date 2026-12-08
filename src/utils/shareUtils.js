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

/**
 * The round 2 part of the share text: a result line and a row of squares.
 * "Name all": one green square for each run found, one black square for
 * each run missed. Trail: one square for each guess, in guess order,
 * green when the run is on the finished trail, black when it is not.
 */
export const round2ShareLines = (game, state, guesses) => {
  if (!game || !state) return ''
  if (game.type === 'trail') {
    if (!state.done) return ''
    const onTrail = new Set(state.trail.map((run) => run.id))
    const named = guesses.filter(
      (id) => id !== game.from.id && id !== game.to.id
    )
    const squares = named.map((id) => (onTrail.has(id) ? '🟩' : '⬛'))
    const word = state.guessCount === 1 ? 'guess' : 'guesses'
    return `Round 2: ${state.guessCount} ${word} (best ${state.par})\n${squareLines(squares)}`
  }
  const found = state.found.length
  const squares = [
    ...Array(found).fill('🟩'),
    ...Array(Math.max(0, game.total - found)).fill('⬛')
  ]
  return `Round 2: ${found}/${game.total} runs\n${squareLines(squares)}`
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
