import { useCallback, useEffect, useState } from 'react'

/**
 * Where the player is in a day's game:
 *   intro1 -> round1 -> board1 -> intro2 -> round2 -> board2
 * Without a round 2, board1 is the end. The stage and each round's start
 * and end times are kept in this browser, so a reload goes back to the
 * same place and the time keeps counting from the first start.
 *
 * Baby mode is kept per round too. Once on, it stays on for that round.
 */
export const STAGES = [
  'intro1',
  'round1',
  'board1',
  'intro2',
  'round2',
  'board2'
]
const RESULT_PAUSE_MS = 1500

const storageKey = (date, name) => `panodle.flow.${date}.${name}`
const read = (date, name) => window.localStorage.getItem(storageKey(date, name))
const write = (date, name, value) =>
  window.localStorage.setItem(storageKey(date, name), String(value))

/** The stage this browser saved for the date, or null. */
export const savedStage = (date) => read(date, 'stage')

/** When a round started in this browser (ms), or null. */
export const roundStartTime = (date, round) =>
  Number(read(date, `start${round}`)) || null

const roundOfStage = (stage) => (stage.endsWith('2') ? 2 : 1)

const ROUND1_STAGES = ['intro1', 'round1', 'board1']

/**
 * The saved stage, or the start. With startAtRound2 (a round 2 card in the
 * archive), a stage in round 1 moves on to round 2's intro.
 */
const firstStage = (date, startAtRound2) => {
  const saved = read(date, 'stage') ?? 'intro1'
  return startAtRound2 && ROUND1_STAGES.includes(saved) ? 'intro2' : saved
}

export const useRoundFlow = (
  date,
  isRoundOver,
  startAtRound2 = false,
  canLeaveRound = () => true
) => {
  const [stage, setStageState] = useState(() => firstStage(date, startAtRound2))

  useEffect(
    () => setStageState(firstStage(date, startAtRound2)),
    [date, startAtRound2]
  )

  const setStage = useCallback(
    (next) => {
      write(date, 'stage', next)
      setStageState(next)
    },
    [date]
  )

  const startRound = useCallback(
    (round) => {
      if (!read(date, `start${round}`)) write(date, `start${round}`, Date.now())
      setStage(`round${round}`)
    },
    [date, setStage]
  )

  /** Seconds from the round's start to its end (or to now). */
  const secondsOf = useCallback(
    (round) => {
      const start = Number(read(date, `start${round}`))
      const end = Number(read(date, `end${round}`)) || Date.now()
      return start ? Math.round((end - start) / 1000) : 0
    },
    [date]
  )

  /** Stops a round's clock early (its score is fixed, play goes on). */
  const markEnd = useCallback(
    (round) => {
      if (!read(date, `end${round}`)) write(date, `end${round}`, Date.now())
    },
    [date]
  )

  // A finished round shows its result for a moment, then its board. Its
  // clock stops when it ends; a round that shows its end with an animation
  // (canLeaveRound false) keeps its board waiting until that is done.
  const round = roundOfStage(stage)
  const isOver = isRoundOver(round)
  const canLeave = canLeaveRound(round)
  useEffect(() => {
    if (stage !== `round${round}` || !isOver) return undefined
    if (!read(date, `end${round}`)) write(date, `end${round}`, Date.now())
    if (!canLeave) return undefined
    const timer = setTimeout(() => setStage(`board${round}`), RESULT_PAUSE_MS)
    return () => clearTimeout(timer)
  }, [stage, round, isOver, canLeave, date, setStage])

  const [babyRounds, setBabyRounds] = useState(() => [])
  useEffect(
    () => setBabyRounds([1, 2].filter((n) => read(date, `baby${n}`))),
    [date]
  )
  const isBaby = useCallback((n) => babyRounds.includes(n), [babyRounds])
  const turnOnBaby = useCallback(
    (n) => {
      write(date, `baby${n}`, 'on')
      setBabyRounds((rounds) => [...new Set([...rounds, n])])
    },
    [date]
  )

  return {
    stage,
    setStage,
    startRound,
    secondsOf,
    markEnd,
    isBaby,
    turnOnBaby
  }
}
