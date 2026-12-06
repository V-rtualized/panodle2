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
