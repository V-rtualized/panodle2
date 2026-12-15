import React, { useEffect, useState } from 'react'
import { Check, X } from 'lucide-react'
import { DifficultyIcon } from '../../utils/difficultyUtils'
import { Stat, Stats } from './Round2Parts'

// How long a pick's answer shows before the next round, and how long a run
// takes to slide out (and the new one to slide in).
export const REVEAL_MS = 1600
export const SLIDE_MS = 350

const KEYFRAMES = `
@keyframes hl-out-left { to { opacity: 0; transform: translateX(-110%) } }
@keyframes hl-out-right { to { opacity: 0; transform: translateX(110%) } }
@keyframes hl-in-left { from { opacity: 0; transform: translateX(-110%) } }
@keyframes hl-in-right { from { opacity: 0; transform: translateX(110%) } }
@keyframes hl-fade-in { from { opacity: 0; transform: translateY(6px) } }
@keyframes hl-pop {
  0% { opacity: 0; transform: scale(0.85) }
  60% { opacity: 1; transform: scale(1.04) }
  100% { opacity: 1; transform: scale(1) }
}
@media (prefers-reduced-motion: reduce) {
  .hl-anim { animation: none !important }
}
`

const GREEN = '#34d399'
const RED = '#f87171'

/** A value with its unit: 1,234 m, 32°, or a plain year (1997). */
const valueText = (value, unit) => {
  if (unit === 'year') return String(value)
  return `${value.toLocaleString('en-US')}${unit === '°' ? '°' : ` ${unit}`}`
}

/**
 * The runs of the next round, in their places on screen: the right run
 * stays where it was and the new run takes the other run's place.
 */
export const nextOrder = (order, winner, nextRuns) =>
  order.map((run) =>
    run.id === winner
      ? nextRuns.find((next) => next.id === winner)
      : nextRuns.find((next) => next.id !== winner)
  )

/** Where the game starts: the round to pick, or the end when it is done. */
const startView = (game, state) => {
  if (state?.done) return { phase: 'end' }
  const round = state?.next ?? game.first
  return { phase: 'pick', round, order: round.runs, entering: null }
}

/**
 * One run of the round. Before the pick it is a button; after it, it shows
 * the run's value, green for the right run and red for a wrong pick.
 */
const RunCard = ({ run, result, isPicked, disabled, onPick, animation }) => {
  const isWinner = result?.winner === run.id
  const value = result?.runs.find((shown) => shown.id === run.id)?.value
  let border = isPicked ? '#60a5fa' : '#475569'
  let background = 'rgba(51, 65, 85, 0.7)'
  if (result && isWinner) {
    border = GREEN
    background = 'rgba(16, 185, 129, 0.3)'
  } else if (result && isPicked) {
    border = RED
    background = 'rgba(239, 68, 68, 0.25)'
  } else if (result) {
    border = '#475569'
    background = 'rgba(51, 65, 85, 0.5)'
  }
  return (
    <button
      type="button"
      className="hl-anim"
      disabled={disabled}
      onClick={() => onPick(run.id)}
      style={{
        flex: '1 1 0',
        minWidth: 0,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 8,
        minHeight: 132,
        padding: '14px 10px',
        border: `2px solid ${border}`,
        borderRadius: 16,
        background,
        color: '#ffffff',
        font: 'inherit',
        cursor: disabled ? 'default' : 'pointer',
        transition: 'border-color 200ms, background 200ms',
        animation
      }}>
      <DifficultyIcon difficulty={run.difficulty} size={16} />
      <span style={{ fontSize: 17, fontWeight: 800, lineHeight: 1.2 }}>
        {run.name}
      </span>
      {result && (
        <span
          className="hl-anim"
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 6,
            fontSize: 20,
            fontWeight: 800,
            fontVariantNumeric: 'tabular-nums',
            color: isWinner ? GREEN : isPicked ? RED : '#cbd5e1',
            animation: 'hl-fade-in 250ms ease-out'
          }}>
          {isWinner && <Check size={18} strokeWidth={3} />}
          {!isWinner && isPicked && <X size={18} strokeWidth={3} />}
          {valueText(value, result.unit)}
        </span>
      )}
      {isPicked && (
        <span style={{ fontSize: 11, color: '#cbd5e1' }}>Your pick</span>
      )}
    </button>
  )
}

/** The end of the game: the score, with a mark for each round. */
const FinalScore = ({ state }) => (
  <div
    className="hl-anim"
    style={{
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      gap: 10,
      padding: '24px 0',
      animation: 'hl-pop 500ms ease-out both'
    }}>
    <div style={{ fontSize: 44, fontWeight: 800, color: '#ffffff' }}>
      {state.right}/{state.total}
    </div>
    <div style={{ display: 'flex', gap: 8 }}>
      {state.results.map((result) =>
        result.right ? (
          <Check key={result.number} size={26} strokeWidth={3} color={GREEN} />
        ) : (
          <X key={result.number} size={26} strokeWidth={3} color={RED} />
        )
      )}
    </div>
    <div style={{ fontWeight: 800, color: GREEN }}>
      You got {state.right} of {state.total} right.
    </div>
  </div>
)

/** A round already played: the question, both runs with their values. */
const PlayedRound = ({ result }) => (
  <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
    <div style={{ fontWeight: 800, color: '#e2e8f0' }}>
      Round {result.number}: {result.question}
    </div>
    {result.runs.map((run) => {
      const isWinner = run.id === result.winner
      const isPick = run.id === result.picked
      let background = 'rgba(51, 65, 85, 0.6)'
      if (isWinner) background = 'rgba(16, 185, 129, 0.35)'
      else if (isPick) background = 'rgba(239, 68, 68, 0.3)'
      return (
        <div
          key={run.id}
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            padding: '6px 10px',
            borderRadius: 10,
            background
          }}>
          <DifficultyIcon difficulty={run.difficulty} size={12} />
          <span style={{ flex: 1, fontWeight: 700 }}>
            {run.name}
            {isPick && (
              <span style={{ fontWeight: 400, color: '#cbd5e1' }}>
                {' '}
                (your pick)
              </span>
            )}
          </span>
          <span style={{ fontWeight: 700, fontVariantNumeric: 'tabular-nums' }}>
            {valueText(run.value, result.unit)}
          </span>
          {isWinner && <Check size={16} strokeWidth={3} color={GREEN} />}
          {!isWinner && isPick && <X size={16} strokeWidth={3} color={RED} />}
          {!isWinner && !isPick && <span style={{ width: 16 }} />}
        </div>
      )
    })}
  </div>
)

/** All three rounds after the game: questions, picks, answers, values. */
export const HigherLowerSummary = ({ state }) =>
  state?.results?.length ? (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      {state.results.map((result) => (
        <PlayedRound key={result.number} result={result} />
      ))}
    </div>
  ) : null

/**
 * Higher or lower: three rounds of two runs; pick the one that is higher
 * (or lower) in that round's measure. After each pick both values show
 * and the right run is marked. The right run stays in its place, the
 * other run slides out and the next round's new run slides in. After the
 * last round the score shows and onFinished is called; the board then
 * lists all three rounds. Score: picks right, out of 3. No map.
 */
const HigherLowerRound = ({ game, round2, onFinished }) => {
  const state = round2.state
  const results = state?.results ?? []
  const total = state?.total ?? game.rounds
  const [view, setView] = useState(() => startView(game, state))
  const result = view.round ? results[view.round.number - 1] : undefined

  // The pick's answer has come back: show it.
  useEffect(() => {
    if (view.phase === 'pick' && result) {
      setView((now) => ({ ...now, phase: 'reveal' }))
    }
  }, [view.phase, result])

  // After the answer, the other run slides out, then the next round's run
  // slides into its place. After the last round comes the end.
  useEffect(() => {
    if (view.phase === 'reveal') {
      const timer = setTimeout(
        () =>
          setView((now) =>
            state?.next ? { ...now, phase: 'out' } : { phase: 'end' }
          ),
        REVEAL_MS
      )
      return () => clearTimeout(timer)
    }
    if (view.phase === 'out') {
      const timer = setTimeout(() => {
        const order = nextOrder(view.order, result.winner, state.next.runs)
        setView({
          phase: 'pick',
          round: state.next,
          order,
          entering: order.findIndex((run) => run.id !== result.winner)
        })
      }, SLIDE_MS)
      return () => clearTimeout(timer)
    }
    return undefined
  }, [view, state, result])

  useEffect(() => {
    if (view.phase === 'end' && onFinished) onFinished()
  }, [view.phase, onFinished])

  if (view.phase === 'end') {
    return (
      <>
        <style>{KEYFRAMES}</style>
        {state?.done && <FinalScore state={state} />}
      </>
    )
  }

  // Rounds whose answer has been shown count toward Right.
  const shownUpTo =
    view.phase === 'pick' ? view.round.number - 1 : view.round.number
  const right = results.filter(
    (shown) => shown.number <= shownUpTo && shown.right
  ).length
  // A pick that is in (the server may still be checking it).
  const pickedId = round2.guesses[view.round.number - 1] ?? null
  const isLocked = view.phase !== 'pick' || Boolean(pickedId)

  const sideOf = (index) => (index === 0 ? 'left' : 'right')
  const animationOf = (run, index) => {
    if (view.phase === 'out' && run.id !== result?.winner) {
      return `hl-out-${sideOf(index)} ${SLIDE_MS}ms ease-in forwards`
    }
    if (view.phase === 'pick' && view.entering === index) {
      return `hl-in-${sideOf(index)} ${SLIDE_MS}ms ease-out`
    }
    return undefined
  }

  return (
    <>
      <style>{KEYFRAMES}</style>
      <Stats>
        <Stat label="Right" value={`${right}/${total}`} />
        <Stat label="Round" value={`${view.round.number}/${total}`} />
      </Stats>
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          gap: 12,
          overflow: 'hidden'
        }}>
        <div
          key={view.round.number}
          className="hl-anim"
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: 4,
            animation: 'hl-fade-in 300ms ease-out'
          }}>
          <div style={{ fontSize: 13, fontWeight: 700, color: '#94a3b8' }}>
            Round {view.round.number} of {total}
          </div>
          <div style={{ fontSize: 20, fontWeight: 800 }}>
            {view.round.question}
          </div>
        </div>
        <div style={{ display: 'flex', gap: 10 }}>
          {view.order.map((run, index) => (
            <RunCard
              key={run.id}
              run={run}
              result={view.phase === 'pick' ? undefined : result}
              isPicked={pickedId === run.id}
              disabled={isLocked}
              onPick={round2.guess}
              animation={animationOf(run, index)}
            />
          ))}
        </div>
      </div>
    </>
  )
}

export default HigherLowerRound
