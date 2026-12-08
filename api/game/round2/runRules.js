/**
 * Rules that pick a set of runs, for "name all" games ("name all the runs
 * in Sun Bowl") and trail games ("a trail that includes a Glades run").
 * A rule is an object with exactly one of these keys. Its value is some
 * text, or a list of texts (a run then matches any of them).
 */
const RULES = {
  zone: {
    matches: (run, zone) => run.zone === zone,
    describe: (zone) => `in ${zone}`,
    describeOne: (zone) => `a run in ${zone}`
  },
  nameContains: {
    matches: (run, text) => run.name.toLowerCase().includes(text.toLowerCase()),
    describe: (text) => `with "${text}" in the name`,
    describeOne: (text) => `a run with "${text}" in the name`
  },
  difficulty: {
    matches: (run, difficulty) => run.difficulty === difficulty,
    describe: (difficulty) => `that are ${difficulty}`,
    describeOne: (difficulty) => `a ${difficulty} run`
  },
  terrain: {
    matches: (run, terrain) => run.terrain === terrain,
    describe: (terrain) => `with ${terrain} terrain`,
    describeOne: (terrain) => `a run with ${terrain} terrain`
  }
}

/**
 * Reads the rule in `holder` (an object that may hold other keys too).
 * Returns { key, value, matches(run), describe, describeOne }, or throws
 * when the holder has no rule, more than one, or an empty value.
 */
const readRule = (date, holder) => {
  const keys = Object.keys(RULES).filter((key) => key in holder)
  if (keys.length !== 1) {
    throw new Error(
      `${date}: give exactly one of ${Object.keys(RULES).join(', ')}`
    )
  }
  const [key] = keys
  // One value, or a list: a run matches when it matches any of them.
  const value = holder[key]
  const values = Array.isArray(value) ? value : [value]
  if (
    values.length === 0 ||
    values.some((one) => typeof one !== 'string' || one.trim() === '')
  ) {
    throw new Error(`${date}: "${key}" must be some text, or a list of it`)
  }
  const rule = RULES[key]
  const text = values.join(' or ')
  return {
    key,
    value,
    matches: (run) => values.some((one) => rule.matches(run, one)),
    describe: rule.describe(text),
    describeOne: rule.describeOne(text)
  }
}

module.exports = { readRule }
