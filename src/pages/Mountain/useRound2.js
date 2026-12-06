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
 * A "name all" game ends when every run is found, when its time runs out,
 * or when the player stops (`stop`). A trail game ends when the guesses
 * make a downhill trail.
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

  const isTimed = game?.type === 'nameAll'
  const deadline = isTimed && startedAt ? startedAt + game.seconds * 1000 : null
  const isTimeUp = deadline !== null && now >= deadline
  const isFinished = isTimed && (stopped || isTimeUp)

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
    (runId) =>
      setGuesses((previous) => {
        if (previous.includes(runId)) return previous
        const next = [...previous, runId]
        save({ guesses: next })
        return next
      }),
    [save]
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
