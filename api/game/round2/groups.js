/**
 * { "type": "groups", "groups": [{ "label": text, "runs": [4 run ids],
 *   "hint"?: text }, ...], "mistakes"?: number }
 * Sort the runs into their groups of four. A try is four runs; a wrong try
 * is a mistake. After `mistakes` of them (default 6) the score is fixed;
 * the player may then keep going, unscored, or ask for the answers.
 * The groups' order in the schedule is their difficulty: the first is
 * Green (easiest), then Blue, Black, Double Black (hardest).
 * The server does not check a label; it only shows it once the group is
 * found. Score: groups found, then fewest mistakes.
 * Hints: a hint unlocks when 4, 2 and 1 mistakes are left (only those
 * below the game's `mistakes`), so at most 3. A guess of "hint" uses one: it shows the hint of the easiest group not yet found
 * or hinted. A group's hint is its "hint", or else its label. Hints do not
 * change the score, the leaderboard or the share text.
 * Runs may include the name-only runs (see nameOnlyRuns in
 * api/data/osm-runs.json), such as Sunbird.
 */
const crypto = require('crypto')
const { runs, nameOnlyRuns } = require('../../data/osm-runs.json')

// Groups needs only names, so it may also use the runs that have no map
// data (an id and a name, all else blank). No other game uses them.
const tileById = new Map([...runs, ...nameOnlyRuns].map((run) => [run.id, run]))

const publicRun = (id) => {
  const run = tileById.get(id)
  return { id: run.id, name: run.name, difficulty: run.difficulty }
}

const checkRunIds = (date, ids) =>
  ids.forEach((id) => {
    if (!tileById.has(id)) throw new Error(`${date}: unknown run id "${id}"`)
  })

const GROUP_SIZE = 4
const DIFFICULTIES = ['Green', 'Blue', 'Black', 'Double Black']
const DEFAULT_MISTAKES = 6
// Mistakes left when a hint unlocks.
const HINT_AT_MISTAKES_LEFT = [4, 2, 1]
// The guess that uses a hint, in place of a try.
const HINT_GUESS = 'hint'

const prepare = (date, game) => {
  const groups = game.groups
  if (
    !Array.isArray(groups) ||
    groups.length < 2 ||
    groups.length > DIFFICULTIES.length
  ) {
    throw new Error(
      `${date}: "groups" must list 2 to ${DIFFICULTIES.length} groups`
    )
  }
  groups.forEach((group, index) => {
    if (typeof group.label !== 'string' || !group.label.trim()) {
      throw new Error(`${date}: group ${index + 1} needs a "label"`)
    }
    if (!Array.isArray(group.runs) || group.runs.length !== GROUP_SIZE) {
      throw new Error(
        `${date}: group ${index + 1} must list ${GROUP_SIZE} run ids`
      )
    }
    if (
      'hint' in group &&
      (typeof group.hint !== 'string' || !group.hint.trim())
    ) {
      throw new Error(`${date}: group ${index + 1} "hint" must be text`)
    }
    checkRunIds(date, group.runs)
  })
  const allIds = groups.flatMap((group) => group.runs)
  if (new Set(allIds).size !== allIds.length) {
    throw new Error(`${date}: a run is in two groups`)
  }
  const mistakes = game.mistakes ?? DEFAULT_MISTAKES
  if (!Number.isInteger(mistakes) || mistakes < 1) {
    throw new Error(`${date}: "mistakes" must be a whole number above 0`)
  }
  const groupOf = new Map(
    groups.flatMap((group, index) => group.runs.map((id) => [id, index]))
  )
  // Shown in a mixed order that is the same for everyone on the date. Name
  // order would put runs with the same start (a likely group) together.
  const mixKey = (id) =>
    crypto.createHash('md5').update(`${date}:${id}`).digest('hex')
  const shown = [...allIds]
    .sort((a, b) => mixKey(a).localeCompare(mixKey(b)))
    .map(publicRun)
  return {
    description: {
      type: 'groups',
      runs: shown,
      groupCount: groups.length,
      groupSize: GROUP_SIZE,
      mistakes,
      subtitle: `Sort the runs into ${groups.length} groups of ${GROUP_SIZE}`
    },
    groups,
    groupOf,
    mistakes
  }
}

/** A try: four different runs of the game, or null. */
const cleanTry = (game, value) => {
  if (!Array.isArray(value) || value.length !== GROUP_SIZE) return null
  const ids = new Set(value)
  if (ids.size !== GROUP_SIZE) return null
  return [...ids].every((id) => game.groupOf.has(id)) ? [...ids].sort() : null
}

const solvedGroup = (game, index) => ({
  difficulty: index,
  label: game.groups[index].label,
  runs: game.groups[index].runs.map(publicRun)
})

// Hints unlocked with `mistakes` made.
const hintsUnlocked = (game, mistakes) =>
  HINT_AT_MISTAKES_LEFT.filter(
    (left) => left < game.mistakes && game.mistakes - mistakes <= left
  ).length

// Mistakes still to make before the next hint, or null when none is left.
const mistakesToNextHint = (game, mistakes) => {
  const left = game.mistakes - mistakes
  const next = HINT_AT_MISTAKES_LEFT.find(
    (at) => at < game.mistakes && at < left
  )
  return next === undefined ? null : left - next
}

const groupHint = (game, index) => ({
  difficulty: index,
  hint: game.groups[index].hint ?? game.groups[index].label
})

/**
 * guesses: tries, oldest first; each try is four run ids, or "hint" to use
 * a hint (one with none to use does nothing). A try that is
 * not four runs of the game, uses a found group's run, or repeats an
 * earlier try, does not count.
 *
 * The score is fixed when every group is found or the mistakes run out
 * (outOfMistakes). After that, tries still count, unscored: a group found
 * then has `unscored: true`, and more wrong tries change nothing.
 * The game is done when every group is found or `finished` (the player
 * asked for the answers). Only then come the unfound groups and the
 * scored tries' groups (for the share text), so they cannot help a player.
 */
const check = (game, guesses, finished) => {
  const solved = []
  const solvedSet = new Set()
  const seen = new Set()
  const tries = []
  let mistakes = 0
  let scoredFound = 0
  let oneAway = false
  const hinted = []
  const isScored = () =>
    mistakes < game.mistakes && solved.length < game.groups.length
  ;(Array.isArray(guesses) ? guesses : []).forEach((value) => {
    if (solved.length === game.groups.length) return
    if (value === HINT_GUESS) {
      if (hinted.length >= hintsUnlocked(game, mistakes)) return
      // The easiest group not yet found or hinted (groups are in
      // difficulty order).
      const next = game.groups.findIndex(
        (group, index) => !solvedSet.has(index) && !hinted.includes(index)
      )
      if (next !== -1) hinted.push(next)
      return
    }
    const ids = cleanTry(game, value)
    if (!ids) return
    if (ids.some((id) => solvedSet.has(game.groupOf.get(id)))) return
    const key = ids.join(',')
    if (seen.has(key)) return
    seen.add(key)
    const scored = isScored()
    const groupIndexes = ids.map((id) => game.groupOf.get(id))
    if (scored) tries.push(groupIndexes)
    const counts = new Map()
    groupIndexes.forEach((index) =>
      counts.set(index, (counts.get(index) ?? 0) + 1)
    )
    const most = Math.max(...counts.values())
    if (most === GROUP_SIZE) {
      solved.push({ index: groupIndexes[0], scored })
      solvedSet.add(groupIndexes[0])
      if (scored) scoredFound += 1
      oneAway = false
    } else {
      if (scored) mistakes += 1
      oneAway = most === GROUP_SIZE - 1
    }
  })
  const allFound = solved.length === game.groups.length
  const won = scoredFound === game.groups.length
  const done = allFound || Boolean(finished)
  const unlocked = hintsUnlocked(game, mistakes)
  // Hints to use: at most one for each group neither found nor hinted.
  const hintable = game.groups.filter(
    (group, index) => !solvedSet.has(index) && !hinted.includes(index)
  ).length
  const state = {
    done,
    won,
    outOfMistakes: mistakes >= game.mistakes,
    scoredFound,
    mistakes,
    mistakesLeft: game.mistakes - mistakes,
    oneAway: !done && oneAway,
    seenCount: seen.size,
    hints: hinted.map((index) => groupHint(game, index)),
    hintsToUse: done ? 0 : Math.min(unlocked - hinted.length, hintable),
    mistakesToNextHint: mistakesToNextHint(game, mistakes),
    solved: solved.map(({ index, scored }) => ({
      ...solvedGroup(game, index),
      ...(scored ? {} : { unscored: true })
    }))
  }
  if (!done) return state
  return {
    ...state,
    tries,
    unsolved: game.groups
      .map((group, index) => index)
      .filter((index) => !solvedSet.has(index))
      .map((index) => solvedGroup(game, index))
  }
}

// Each group found is worth more than any number of mistakes.
const GROUP_RANK = 100

/**
 * Only a round whose score is fixed has a score: every group found, or
 * the mistakes used up. Leaving early is not a result.
 */
const score = (game, state) =>
  state.won || state.outOfMistakes
    ? {
        rankPrimary: -state.scoredFound * GROUP_RANK + state.mistakes,
        result: {
          found: state.scoredFound,
          total: game.groups.length,
          mistakes: state.mistakes
        }
      }
    : null

module.exports = { prepare, check, score, HINT_GUESS }
