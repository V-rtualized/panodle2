import React from 'react'
import GuessInput from './GuessInput'
import {
  RunTag,
  Tags,
  Stat,
  Stats,
  SmallButton,
  Timer,
  inShowOrder,
  trailText,
  countOf
} from './Round2Parts'
import {
  BuildTrailRound,
  FindItRound,
  MysteryTrailRound,
  OrderRound
} from './Round2Games'
import GroupsRound from './GroupsRound'
import CrosswordRound from './CrosswordRound'
import HigherLowerRound from './HigherLowerRound'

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
      <SmallButton onClick={round2.stop}>Stop now</SmallButton>
    </div>
  )
  return (
    <>
      <Stats>
        <Stat label="Found" value={`${found.length}/${game.total}`} />
        <Timer seconds={round2.secondsLeft ?? game.seconds} />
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

const GAMES = {
  trail: TrailRound,
  nameAll: NameAllRound,
  findIt: FindItRound,
  mysteryTrail: MysteryTrailRound,
  buildTrail: BuildTrailRound,
  order: OrderRound,
  groups: GroupsRound,
  crossword: CrosswordRound,
  higherLower: HigherLowerRound
}

/** Runs the guess box does not offer, by game type. */
const excludedIds = (game, round2) => {
  if (game.type === 'buildTrail') {
    return new Set((round2.state?.trail ?? []).map((run) => run.id))
  }
  const excluded = new Set(round2.guesses)
  if (game.type === 'trail') {
    excluded.add(game.from.id)
    excluded.add(game.to.id)
  }
  return excluded
}

/**
 * Round 2, by game type. Lifts cannot be guessed; only runs.
 * showSuggestions comes from the game's schedule entry. With inputAtBottom
 * (phones) the guess box is last, under the guessed runs.
 * findIt: { pending, confirm } for "find it": the run the player
 * selected on the map, and a function that sends it as the answer.
 * date: the game's date, for a crossword's saved letters.
 */
const Round2 = ({
  date,
  game,
  round2,
  runs,
  showSuggestions,
  inputAtBottom,
  findIt,
  onFinished
}) => {
  const runsById = new Map(runs.map((run) => [run.id, run]))
  const input = (
    <GuessInput
      runs={runs}
      excludedIds={excludedIds(game, round2)}
      onGuess={round2.guess}
      showSuggestions={showSuggestions}
      // A list of names would give away the runs with the text in them.
      hideOtherNames={game.type === 'nameAll' && 'nameContains' in game.rule}
      placeholder={
        showSuggestions ? 'Type a run name...' : 'Type the full run name...'
      }
    />
  )
  const Game = GAMES[game.type]
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <Game
        game={game}
        round2={round2}
        runsById={runsById}
        input={input}
        isOver={round2.isOver}
        inputAtBottom={inputAtBottom}
        findIt={findIt}
        date={date}
        onFinished={onFinished}
      />
    </div>
  )
}

export default Round2
