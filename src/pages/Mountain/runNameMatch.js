/**
 * Finds the run a player meant from typed text, strictly.
 *
 * Capitals, spaces and punctuation do not count ("devils drop" finds
 * "Devil's Drop"). A small typing error is allowed only in longer names:
 * 1 letter from 5 letters, 2 letters from 9. Text that is only the start of
 * a name never matches, so "Sun" does not find "Sun's Out".
 */

const normalize = (text) =>
  text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[^a-z0-9]/g, '')

const allowedErrors = (length) => {
  if (length >= 9) return 2
  if (length >= 5) return 1
  return 0
}

/** Levenshtein distance; stops early once it passes `limit`. */
const editDistance = (a, b, limit) => {
  if (Math.abs(a.length - b.length) > limit) return limit + 1
  let previous = Array.from({ length: b.length + 1 }, (_, i) => i)
  for (let i = 1; i <= a.length; i += 1) {
    const current = [i]
    for (let j = 1; j <= b.length; j += 1) {
      current[j] = Math.min(
        previous[j] + 1,
        current[j - 1] + 1,
        previous[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)
      )
    }
    if (Math.min(...current) > limit) return limit + 1
    previous = current
  }
  return previous[b.length]
}

/**
 * The runs whose name the text means: one run, several runs that share
 * one name (they differ by difficulty), or [] when no single name is close
 * enough.
 */
export const matchRunName = (runs, text) => {
  const typed = normalize(text)
  if (!typed) return []
  const exact = runs.filter((run) => normalize(run.name) === typed)
  if (exact.length > 0) return exact

  const limit = allowedErrors(typed.length)
  if (limit === 0) return []
  const scored = runs
    .map((run) => ({
      run,
      distance: editDistance(typed, normalize(run.name), limit)
    }))
    .filter(({ distance }) => distance <= limit)
  if (scored.length === 0) return []
  const best = Math.min(...scored.map(({ distance }) => distance))
  const closest = scored.filter(({ distance }) => distance === best)
  const names = new Set(closest.map(({ run }) => run.name))
  return names.size === 1 ? closest.map(({ run }) => run) : []
}

/** Runs whose name contains the text, for the suggestion list. */
export const searchRunNames = (runs, text, limit = 8) => {
  const typed = normalize(text)
  if (!typed) return []
  return runs
    .filter((run) => normalize(run.name).includes(typed))
    .sort(
      (a, b) =>
        normalize(a.name).indexOf(typed) - normalize(b.name).indexOf(typed) ||
        a.name.localeCompare(b.name)
    )
    .slice(0, limit)
}
