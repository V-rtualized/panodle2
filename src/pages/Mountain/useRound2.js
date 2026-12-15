import { useCallback, useEffect, useState } from 'react'
import { api } from '../../services/api'

const storageKey = (date) => `panodle.round2.${date}`

const readSaved = (date) => {
  try {
    return JSON.parse(window.localStorage.getItem(storageKey(date))) ?? {}
  } catch {
    return {}
  }
}

/**
 * Round 2 guesses and the server's answer to them. The guesses (oldest
 * first) are kept in this browser; the server works out the state again
 * on each load, so the answers never live in the browser.
 *
 * A guess is a run id. The server says when the game is done. A timed
 * game ("name all", mystery trail) also ends when its time runs out, and any game ends when the player stops (`stop`:
 * "Stop now", or "Give up" in a trail you build).
 * In a trail you build, a run that did not fit may be named again later.
 */
export const useRound2 = (date, game, startedAt) => {
  const [guesses, setGuesses] = useState([])
  const [stopped, setStopped] = useState(false)
  const [state, setState] = useState(null)
  const [now, setNow] = useState(Date.now())

  useEffect(() => {
    const saved = readSaved(date)
    setGuesses(saved.guesses ?? [])
    setStopped(Boolean(saved.stopped))
    setState(null)
  }, [date])

  const isTimed = typeof game?.seconds === 'number'
  const deadline = isTimed && startedAt ? startedAt + game.seconds * 1000 : null
  const isTimeUp = deadline !== null && now >= deadline
  const isFinished = stopped || isTimeUp
  // A trail run that did not fit may be named again later, and "find it"
  // may select the same run for two names. A crossword's guess is the
  // whole grid, which may come back to an earlier one. Groups may use
  // "hint" more than once (the server skips a repeated try). In higher or
  // lower, the run that goes on may be picked again in the next round.
  const allowRepeats = [
    'buildTrail',
    'findIt',
    'crossword',
    'groups',
    'higherLower'
  ].includes(game?.type)

  // The clock for a "name all" game.
  useEffect(() => {
    if (!deadline || isFinished) return undefined
    const timer = setInterval(() => setNow(Date.now()), 250)
    return () => clearInterval(timer)
  }, [deadline, isFinished])

  useEffect(() => {
    if (!game) return undefined
    let cancelled = false
    api
      .checkRound2(date, guesses, isFinished)
      .then((response) => !cancelled && response.success && setState(response))
      .catch((err) => console.error('Round 2 check failed:', err))
    return () => {
      cancelled = true
    }
  }, [date, game, guesses, isFinished])

  const save = useCallback(
    (next) =>
      window.localStorage.setItem(
        storageKey(date),
        JSON.stringify({ ...readSaved(date), ...next })
      ),
    [date]
  )

  const guess = useCallback(
    (value) =>
      setGuesses((previous) => {
        if (!allowRepeats && previous.includes(value)) return previous
        const next = [...previous, value]
        save({ guesses: next })
        return next
      }),
    [save, allowRepeats]
  )

  const stop = useCallback(() => {
    setStopped(true)
    save({ stopped: true })
  }, [save])

  return {
    guesses,
    state,
    isOver: Boolean(state?.done) || isFinished,
    secondsLeft: deadline
      ? Math.max(0, Math.ceil((deadline - now) / 1000))
      : null,
    guess,
    stop
  }
}
