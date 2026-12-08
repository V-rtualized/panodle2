/**
 * { "type": "crossword", "words": [{ "word": "BOOMERANG", "x": 1, "y": 0,
 *   "dir": "across" | "down", "clue": text, "star"?: true }, ...] }
 * Fill in the grid from the clues. Words are capital letters only (Fritz's
 * is FRITZS). x and y are the word's first cell, from the top left.
 * Words are numbered in reading order. A "star" word (one at most) has a
 * star in its first cell in place of a number: the mystery word, such as
 * the lift that the other runs come off.
 *
 * A guess is the whole grid as one string: one character for each letter
 * cell, in reading order, "." for an empty cell. The game is won when a
 * guess is the full answer. Giving up (finished) ends it; the score is then
 * the number of words right in the last guess.
 * Score: a win beats any give-up, then more words right; the time breaks
 * ties.
 */
const key = (x, y) => `${x},${y}`

const wordCells = (word) =>
  Array.from(word.word, (_, i) =>
    word.dir === 'across' ? [word.x + i, word.y] : [word.x, word.y + i]
  )

const checkWord = (date, word, index) => {
  const name = `${date}: word ${index + 1}`
  if (typeof word.word !== 'string' || !/^[A-Z]{2,}$/.test(word.word)) {
    throw new Error(`${name} must be 2 or more capital letters`)
  }
  if (!Number.isInteger(word.x) || word.x < 0) {
    throw new Error(`${name} needs an "x" of 0 or more`)
  }
  if (!Number.isInteger(word.y) || word.y < 0) {
    throw new Error(`${name} needs a "y" of 0 or more`)
  }
  if (!['across', 'down'].includes(word.dir)) {
    throw new Error(`${name} needs a "dir" of "across" or "down"`)
  }
  if (typeof word.clue !== 'string' || !word.clue.trim()) {
    throw new Error(`${name} needs a "clue"`)
  }
}

const prepare = (date, game) => {
  const words = game.words
  if (!Array.isArray(words) || words.length < 2) {
    throw new Error(`${date}: "words" must list 2 or more words`)
  }
  words.forEach((word, index) => checkWord(date, word, index))
  if (words.filter((word) => word.star).length > 1) {
    throw new Error(`${date}: only one word may have a star`)
  }
  const letters = new Map()
  words.forEach((word) =>
    wordCells(word).forEach(([x, y], i) => {
      const before = letters.get(key(x, y))
      if (before && before !== word.word[i]) {
        throw new Error(`${date}: "${word.word}" does not fit at ${x},${y}`)
      }
      letters.set(key(x, y), word.word[i])
    })
  )
  // Every letter cell, in reading order. A guess has one character each.
  const cells = [...letters.keys()]
    .map((cell) => cell.split(',').map(Number))
    .sort(([ax, ay], [bx, by]) => ay - by || ax - bx)
  const cellIndex = new Map(cells.map(([x, y], i) => [key(x, y), i]))
  const answer = cells.map(([x, y]) => letters.get(key(x, y))).join('')

  // Numbers in reading order; a star word's first cell has no number of
  // its own, unless another word also starts there.
  const numbered = [
    ...new Set(
      words.filter((word) => !word.star).map((word) => key(word.x, word.y))
    )
  ].sort((a, b) => cellIndex.get(a) - cellIndex.get(b))
  const shown = words
    .map((word) => ({
      label: word.star
        ? '★'
        : String(numbered.indexOf(key(word.x, word.y)) + 1),
      dir: word.dir,
      x: word.x,
      y: word.y,
      length: word.word.length,
      clue: word.clue,
      ...(word.star ? { star: true } : {}),
      cells: wordCells(word).map(([x, y]) => cellIndex.get(key(x, y)))
    }))
    .sort(
      (a, b) =>
        (a.dir === b.dir ? 0 : a.dir === 'across' ? -1 : 1) ||
        Boolean(a.star) - Boolean(b.star) ||
        Number(a.label) - Number(b.label)
    )
  return {
    description: {
      type: 'crossword',
      width: Math.max(...cells.map(([x]) => x)) + 1,
      height: Math.max(...cells.map(([, y]) => y)) + 1,
      cells,
      words: shown,
      subtitle: 'Crossword'
    },
    answer,
    words: shown
  }
}

const isRight = (game, guess, word) =>
  word.cells.every((cell) => guess[cell] === game.answer[cell])

/**
 * guesses: grids, oldest first (see the top of this file). A guess of the
 * wrong length or with other characters does not count. Only the last
 * good guess matters.
 * The answer and which words are right come only when the game is done,
 * so they cannot help a player.
 */
const check = (game, guesses, finished) => {
  const good = (Array.isArray(guesses) ? guesses : []).filter(
    (guess) =>
      typeof guess === 'string' &&
      guess.length === game.answer.length &&
      /^[A-Z.]*$/.test(guess)
  )
  const won = good.includes(game.answer)
  const done = won || Boolean(finished)
  if (!done) return { done, won }
  const last = won ? game.answer : (good.at(-1) ?? '')
  const right = game.words.filter((word) => isRight(game, last, word))
  return {
    done,
    won,
    gaveUp: !won,
    wordsRight: right.length,
    total: game.words.length,
    rightLabels: right.map((word) => `${word.dir}:${word.label}`),
    answer: game.answer
  }
}

// A win ranks above every give-up.
const GAVE_UP_RANK = 1000

/** Only a done round has a score: a win, or a give-up. */
const score = (game, state) =>
  state.done
    ? {
        rankPrimary: state.won ? 0 : GAVE_UP_RANK - state.wordsRight,
        result: {
          words: state.wordsRight,
          total: state.total,
          solved: state.won
        }
      }
    : null

module.exports = { prepare, check, score }
