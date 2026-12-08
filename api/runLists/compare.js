/**
 * Hint statuses for one guess against the daily run.
 * Both runs use the shared run shape (see index.js).
 */
const compareValues = (guessed, answer) =>
  guessed === answer ? 'correct' : 'incorrect'

const compareNumbers = (guessed, answer) => {
  if (guessed === answer) return 'correct'
  return guessed < answer ? 'higher' : 'lower'
}

// A number that may be unknown (null): two unknowns match; one unknown
// gives no arrow.
const compareMaybeNumbers = (guessed, answer) =>
  guessed == null || answer == null
    ? guessed == answer
      ? 'correct'
      : 'incorrect'
    : compareNumbers(guessed, answer)

const compareSets = (guessed, answer) => {
  const answerSet = new Set(answer)
  const shared = guessed.filter((value) => answerSet.has(value))
  if (guessed.length === answer.length && shared.length === guessed.length) {
    return 'correct'
  }
  return shared.length > 0 ? 'partial' : 'incorrect'
}

/** Hints for the original run list (days before the mountain game). */
const compareRuns = (guessed, answer) => ({
  correct: guessed.id === answer.id,
  lift: compareValues(guessed.lift, answer.lift),
  zone: compareValues(guessed.zone, answer.zone),
  difficulty: compareValues(guessed.difficulty, answer.difficulty),
  category: compareSets(guessed.category, answer.category),
  length: compareNumbers(guessed.length, answer.length),
  starting_elevation: compareNumbers(
    guessed.starting_elevation,
    answer.starting_elevation
  ),
  ending_elevation: compareNumbers(
    guessed.ending_elevation,
    answer.ending_elevation
  )
})

/** Hints for the mountain game (OpenStreetMap run list). */
const compareMountainRuns = (guessed, answer) => ({
  correct: guessed.id === answer.id,
  lift: compareValues(guessed.lift, answer.lift),
  zone: compareValues(guessed.zone, answer.zone),
  difficulty: compareValues(guessed.difficulty, answer.difficulty),
  terrain: compareValues(guessed.terrain, answer.terrain),
  length: compareNumbers(guessed.length, answer.length),
  max_slope: compareNumbers(guessed.max_slope, answer.max_slope),
  starting_elevation: compareNumbers(
    guessed.starting_elevation,
    answer.starting_elevation
  ),
  year: compareMaybeNumbers(guessed.year, answer.year)
})

module.exports = { compareRuns, compareMountainRuns }
