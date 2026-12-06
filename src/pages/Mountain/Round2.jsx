import React from 'react'
import { Check, X } from 'lucide-react'
import { DifficultyIcon } from '../../utils/difficultyUtils'
import { formatSeconds } from '../../components/Leaderboard/Leaderboard'
import GuessInput from './GuessInput'

// Tag looks: good (found, or on your trail), wrong (not a match), missed
// (an answer you did not find), end (a trail's first or last run), and
// plain (a trail guess: trail guesses are never right or wrong).
const TAG_BACKGROUNDS = {
  good: 'rgba(16, 185, 129, 0.85)',
  end: 'rgba(37, 99, 235, 0.85)',
  missed: 'transparent'
}

const RunTag = ({ run, status }) => (
  <span
    style={{
      display: 'inline-flex',
      alignItems: 'center',
      gap: 5,
      padding: '4px 9px',
      borderRadius: 999,
      fontSize: 13,
      fontWeight: 700,
      background: TAG_BACKGROUNDS[status] ?? 'rgba(71, 85, 105, 0.7)',
      border:
        status === 'missed' ? '1px dashed #64748b' : '1px solid transparent',
      color: status === 'missed' ? '#94a3b8' : '#ffffff'
    }}>
    {status === 'good' && <Check size={13} strokeWidth={3} />}
    {status === 'wrong' && <X size={13} strokeWidth={3} />}
    <DifficultyIcon difficulty={run.difficulty} size={11} />
    {run.name}
  </span>
)

const Tags = ({ children }) => (
  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>{children}</div>
)

const Stat = ({ label, value }) => (
  <div style={{ textAlign: 'center' }}>
    <div style={{ fontSize: 22, fontWeight: 800, color: '#ffffff' }}>
      {value}
    </div>
    <div
      style={{
        fontSize: 11,
        color: '#94a3b8',
        textTransform: 'uppercase',
        letterSpacing: 0.5
      }}>
      {label}
    </div>
  </div>
)

const Stats = ({ children }) => (
  <div
    style={{
      display: 'flex',
      justifyContent: 'space-around',
      padding: '8px 0',
      borderRadius: 12,
      background: 'rgba(51, 65, 85, 0.5)'
    }}>
    {children}
  </div>
)

/**
 * Guessed runs in the order to show: newest first, or oldest first when the
 * guess box is under them, so the newest is next to the box.
 */
const inShowOrder = (ids, inputAtBottom) =>
  inputAtBottom ? ids : [...ids].reverse()

const trailText = (runs) => runs.map((run) => run.name).join(' -> ')

const countOf = (count, one, many) => `${count} ${count === 1 ? one : many}`

/**
 * Ski from one run to another: name runs, in any order, until they make a
 * downhill trail. Every name counts as a guess; none is right or wrong.
 * After the win, the best possible trail shows too.
 */
const TrailRound = ({ game, round2, runsById, input, inputAtBottom }) => {
  const named = round2.guesses.filter(
    (id) => id !== game.from.id && id !== game.to.id
  )
  const state = round2.state
  const onYourTrail = new Set((state?.trail ?? []).map((run) => run.id))
  const entry = state?.done ? (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
      <div style={{ fontWeight: 800, color: '#34d399' }}>
        You made it in {countOf(state.guessCount, 'guess', 'guesses')}!
      </div>
      <div style={{ fontSize: 12, color: '#cbd5e1' }}>
        Your trail: {trailText(state.trail)}
      </div>
      <div style={{ fontSize: 12, color: '#94a3b8' }}>
        Best possible: {countOf(state.par, 'run', 'runs')} between the ends (
        {trailText(state.bestTrail)})
      </div>
    </div>
  ) : (
    input
  )
  return (
    <>
      <Stats>
        <Stat label="Guesses" value={named.length} />
      </Stats>
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 6,
          flexWrap: 'wrap',
          fontSize: 13
        }}>
        <span style={{ color: '#94a3b8' }}>From</span>
        <RunTag run={game.from} status="end" />
        <span style={{ color: '#94a3b8' }}>to</span>
        <RunTag run={game.to} status="end" />
      </div>
      {!inputAtBottom && entry}
      <Tags>
        {inShowOrder(named, inputAtBottom).map((id) => (
          <RunTag
            key={id}
            run={runsById.get(id)}
            status={onYourTrail.has(id) ? 'good' : 'plain'}
          />
        ))}
      </Tags>
      {inputAtBottom && entry}
    </>
  )
}

/** Name as many matching runs as possible before the time runs out. */
const NameAllRound = ({
  game,
  round2,
  runsById,
  input,
  isOver,
  inputAtBottom
}) => {
  const found = round2.state?.found ?? []
  const foundSet = new Set(found)
  const wrong = round2.guesses.filter((id) => !foundSet.has(id))
  const missed = (round2.state?.answers ?? []).filter(
    (run) => !foundSet.has(run.id)
  )
  const entry = isOver ? (
    <div style={{ fontWeight: 800, color: '#34d399' }}>
      {found.length === game.total ? 'You found every run!' : 'Time is up.'}
    </div>
  ) : (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
      {input}
      <button
        type="button"
        onClick={round2.stop}
        style={{
          alignSelf: 'flex-end',
          padding: '4px 12px',
          border: '1px solid #475569',
          borderRadius: 999,
          background: 'transparent',
          color: '#94a3b8',
          font: 'inherit',
          fontSize: 12,
          cursor: 'pointer'
        }}>
        Stop now
      </button>
    </div>
  )
  return (
    <>
      <Stats>
        <Stat label="Found" value={`${found.length}/${game.total}`} />
        <Stat
          label="Time left"
          value={formatSeconds(round2.secondsLeft ?? game.seconds)}
        />
      </Stats>
      {!inputAtBottom && entry}
      <Tags>
        {inShowOrder(found, inputAtBottom).map((id) => (
          <RunTag key={id} run={runsById.get(id)} status="good" />
        ))}
        {inShowOrder(wrong, inputAtBottom).map((id) => (
          <RunTag key={id} run={runsById.get(id)} status="wrong" />
        ))}
      </Tags>
      {missed.length > 0 && (
        <>
          <div style={{ fontSize: 12, color: '#94a3b8' }}>Runs you missed:</div>
          <Tags>
            {missed.map((run) => (
              <RunTag key={run.id} run={run} status="missed" />
            ))}
          </Tags>
        </>
      )}
      {inputAtBottom && entry}
    </>
  )
}

/**
 * Round 2, by game type. Lifts cannot be guessed; only runs.
 * showSuggestions comes from the game's schedule entry. With inputAtBottom
 * (phones) the guess box is last, under the guessed runs.
 */
const Round2 = ({ game, round2, runs, showSuggestions, inputAtBottom }) => {
  const runsById = new Map(runs.map((run) => [run.id, run]))
  const excluded = new Set(round2.guesses)
  if (game.type === 'trail') {
    excluded.add(game.from.id)
    excluded.add(game.to.id)
  }
  const input = (
    <GuessInput
      runs={runs}
      excludedIds={excluded}
      onGuess={round2.guess}
      showSuggestions={showSuggestions}
      // A list of names would give away the runs with the text in them.
      hideOtherNames={game.type === 'nameAll' && 'nameContains' in game.rule}
      placeholder={
        showSuggestions ? 'Type a run name...' : 'Type the full run name...'
      }
    />
  )
  const Game = game.type === 'trail' ? TrailRound : NameAllRound
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <Game
        game={game}
        round2={round2}
        runsById={runsById}
        input={input}
        isOver={round2.isOver}
        inputAtBottom={inputAtBottom}
      />
    </div>
  )
}

export default Round2
