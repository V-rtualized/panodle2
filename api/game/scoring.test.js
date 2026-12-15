const { round1AnswerAfterLoss, scoreRound } = require('./scoring')
const { runListForDate } = require('../runLists')
const { runs } = require('../data/osm-runs.json')
const { MAX_GUESSES } = require('./gameRules')

const DATE = '2026-12-15'

const wrongGuesses = async (count) => {
  const answer = await runListForDate(DATE).daily(DATE)
  return runs
    .map((run) => run.id)
    .filter((id) => id !== answer.id)
    .slice(0, count)
}

test('round 1 answer: given after every guess is used and none is right', async () => {
  const answer = await runListForDate(DATE).daily(DATE)
  const guesses = await wrongGuesses(MAX_GUESSES)
  expect(await round1AnswerAfterLoss(DATE, guesses)).toEqual(answer)
  expect((await scoreRound(DATE, 1, guesses)).result.won).toBe(false)
})

test('round 1 answer: not given before the round is over', async () => {
  const guesses = await wrongGuesses(MAX_GUESSES - 1)
  expect(await round1AnswerAfterLoss(DATE, guesses)).toBeNull()
  expect(await round1AnswerAfterLoss(DATE, [])).toBeNull()
  expect(await round1AnswerAfterLoss(DATE, undefined)).toBeNull()
})

test('round 1 answer: repeated or made-up runs do not count as guesses', async () => {
  const guesses = await wrongGuesses(MAX_GUESSES - 1)
  expect(await round1AnswerAfterLoss(DATE, [...guesses, guesses[0]])).toBeNull()
  expect(
    await round1AnswerAfterLoss(DATE, [...guesses, 'not-a-run'])
  ).toBeNull()
})

test('round 1 answer: not given for a won round', async () => {
  const answer = await runListForDate(DATE).daily(DATE)
  const guesses = await wrongGuesses(MAX_GUESSES - 1)
  expect(await round1AnswerAfterLoss(DATE, [...guesses, answer.id])).toBeNull()
})
