import React, { useEffect, useState } from 'react'
import { ArrowDown, ArrowUp, Check, X } from 'lucide-react'
import { DifficultyIcon } from '../../utils/difficultyUtils'
import { buttonStyle } from '../../components/Leaderboard/LeaderboardSignup'
import {
  RunTag,
  Tags,
  Stat,
  Stats,
  SmallButton,
  Timer,
  inShowOrder,
  trailText,
  countOf,
  formatMetres
} from './Round2Parts'

const Note = ({ color = '#94a3b8', children }) => (
  <div style={{ fontSize: 13, color }}>{children}</div>
)

const Done = ({ children }) => (
  <div style={{ fontWeight: 800, color: '#34d399' }}>{children}</div>
)

/**
 * Find it: the game names a run; the player selects a run on the map
 * (names hidden) and presses Confirm. Score: the average gap in metres
 * between each selected run and the right one, added up. A check mark
 * shows only for the right run.
 */
export const FindItRound = ({ game, round2, findIt }) => {
  const results = round2.state?.results ?? []
  const next = game.runs[results.length]
  const metres = round2.state?.metres ?? 0
  return (
    <>
      <Stats>
        <Stat label="Found" value={`${results.length}/${game.runs.length}`} />
        <Stat label="Metres off" value={metres.toLocaleString('en-US')} />
      </Stats>
      {next ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <div style={{ fontSize: 15 }}>
            Find <RunTag run={next} status="end" />
          </div>
          <Note>
            {findIt?.pending
              ? 'Run selected. Select another run to change it, or confirm.'
              : 'Select the run on the map. Run names are hidden.'}
          </Note>
          <button
            type="button"
            disabled={!findIt?.pending}
            onClick={findIt?.confirm}
            style={{
              ...buttonStyle(true),
              opacity: findIt?.pending ? 1 : 0.45,
              cursor: findIt?.pending ? 'pointer' : 'default'
            }}>
            Confirm
          </button>
        </div>
      ) : (
        <Done>All found: {formatMetres(metres)} off in total.</Done>
      )}
      {results.length > 0 && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          {results.map((result) => (
            <div
              key={result.run.id}
              style={{
                display: 'flex',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: 8
              }}>
              <RunTag
                run={result.run}
                status={result.metres === 0 ? 'good' : 'wrong'}
              />
              {result.metres === 0 ? (
                <span style={{ fontWeight: 700, color: '#34d399' }}>
                  Right run!
                </span>
              ) : (
                <span style={{ fontWeight: 700 }}>
                  {formatMetres(result.metres)} off (you picked{' '}
                  {result.picked.name})
                </span>
              )}
            </div>
          ))}
        </div>
      )}
    </>
  )
}

/**
 * Mystery trail: the trail's runs are lit without names. The player names
 * them in any order before the time runs out; every name counts as a guess.
 */
export const MysteryTrailRound = ({
  game,
  round2,
  runsById,
  input,
  inputAtBottom
}) => {
  const state = round2.state
  const found = state?.found ?? []
  const foundSet = new Set(found)
  const wrong = round2.guesses.filter((id) => !foundSet.has(id))
  let entry = input
  if (state?.done) {
    entry = (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
        <Done>
          You named the trail in {countOf(state.guessCount, 'guess', 'guesses')}
          !
        </Done>
        <Note color="#cbd5e1">The trail: {trailText(state.trail)}</Note>
      </div>
    )
  } else if (round2.isOver) {
    entry = (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
        <Done>
          Time is up: {found.length}/{game.count} runs found.
        </Done>
        {state?.trail && (
          <Note color="#cbd5e1">The trail: {trailText(state.trail)}</Note>
        )}
      </div>
    )
  }
  return (
    <>
      <Stats>
        <Stat label="Found" value={`${found.length}/${game.count}`} />
        <Timer seconds={round2.secondsLeft ?? game.seconds} />
        <Stat label="Guesses" value={round2.guesses.length} />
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
      {inputAtBottom && entry}
    </>
  )
}

/**
 * Build a trail: name runs one at a time; each must join the top or the
 * bottom of the trail. Runs on the trail stay. Score: its length.
 */
export const BuildTrailRound = ({ game, round2, input, inputAtBottom }) => {
  const state = round2.state
  const trail = state?.trail ?? []
  const metres = state?.metres ?? 0
  let entry = input
  if (state?.done) {
    entry = (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
        {state.gaveUp ? (
          <Note color="#fca5a5">You gave up.</Note>
        ) : (
          <Done>Your trail: {formatMetres(metres)}</Done>
        )}
        <Note>
          Best possible: {formatMetres(state.best.metres)} (
          {trailText(state.best.trail)})
        </Note>
      </div>
    )
  } else {
    entry = (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
        {input}
        {state?.rejected && (
          <Note color="#fca5a5">
            {state.rejected.run.name} {state.rejected.reason}.
          </Note>
        )}
        {state?.stuck && (
          <Note color="#fbbf24">
            No run fits your trail any more. You can only give up.
          </Note>
        )}
        <SmallButton onClick={round2.stop}>Give up</SmallButton>
      </div>
    )
  }
  return (
    <>
      <Stats>
        <Stat label="Runs" value={`${trail.length}/${game.runs}`} />
        <Stat label="Length" value={formatMetres(metres)} />
      </Stats>
      <Note>
        Each run must join the top or the bottom of your trail. Runs you add
        stay on the trail.
      </Note>
      {!inputAtBottom && entry}
      {trail.length > 0 && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
          <Note>Your trail, top to bottom:</Note>
          <Tags>
            {trail.map((run) => (
              <RunTag key={run.id} run={run} status="good" />
            ))}
          </Tags>
        </div>
      )}
      {inputAtBottom && entry}
    </>
  )
}

const moveButtonStyle = (enabled) => ({
  display: 'flex',
  padding: 4,
  border: 'none',
  borderRadius: 6,
  background: enabled ? 'rgba(71, 85, 105, 0.8)' : 'transparent',
  color: enabled ? '#e2e8f0' : '#475569',
  cursor: enabled ? 'pointer' : 'default'
})

/** The runs of one part as rows: with arrows while open, marked when done. */
const OrderRows = ({ rows, runById, onMove }) => (
  <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
    {rows.map(({ id, right }, index) => {
      const run = runById.get(id)
      return (
        <div
          key={id}
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            padding: '6px 10px',
            borderRadius: 10,
            background:
              right === null
                ? 'rgba(51, 65, 85, 0.6)'
                : right
                  ? 'rgba(16, 185, 129, 0.35)'
                  : 'rgba(239, 68, 68, 0.3)'
          }}>
          <span style={{ width: 18, fontWeight: 800, color: '#94a3b8' }}>
            {index + 1}
          </span>
          <DifficultyIcon difficulty={run.difficulty} size={12} />
          <span style={{ flex: 1, fontWeight: 700 }}>{run.name}</span>
          {right === null ? (
            <>
              <button
                type="button"
                aria-label={`Move ${run.name} up`}
                disabled={index === 0}
                onClick={() => onMove(index, -1)}
                style={moveButtonStyle(index > 0)}>
                <ArrowUp size={16} />
              </button>
              <button
                type="button"
                aria-label={`Move ${run.name} down`}
                disabled={index === rows.length - 1}
                onClick={() => onMove(index, 1)}
                style={moveButtonStyle(index < rows.length - 1)}>
                <ArrowDown size={16} />
              </button>
            </>
          ) : right ? (
            <Check size={16} strokeWidth={3} color="#34d399" />
          ) : (
            <X size={16} strokeWidth={3} color="#f87171" />
          )}
        </div>
      )
    })}
  </div>
)

const PartHeading = ({ number, count, part }) => (
  <div style={{ fontWeight: 800, color: '#e2e8f0' }}>
    {count > 1 ? `Part ${number}: ` : ''}
    {part.label.charAt(0).toUpperCase() + part.label.slice(1)}
  </div>
)

/**
 * Put them in order: move the runs with the arrows, then submit once.
 * With two parts, the same runs come back in name order to sort another
 * way. Score: how many runs are in the right place, over all parts. This
 * game shows on the whole page, with no map.
 */
export const OrderRound = ({ game, round2 }) => {
  const nameOrder = () => game.runs.map((run) => run.id)
  const [order, setOrder] = useState(nameOrder)
  const state = round2.state
  const doneParts = state?.parts ?? []
  // The part being sorted: one per order sent. While the server checks a
  // sent order, the next part waits.
  const current = round2.guesses.length
  const isChecking = current > doneParts.length
  useEffect(() => setOrder(game.runs.map((run) => run.id)), [game, current])
  const runById = new Map(game.runs.map((run) => [run.id, run]))
  const move = (index, step) =>
    setOrder((previous) => {
      const next = [...previous]
      ;[next[index], next[index + step]] = [next[index + step], next[index]]
      return next
    })
  const partCount = game.parts.length
  return (
    <>
      {doneParts.map((result, index) => {
        const part = game.parts[index]
        return (
          <div
            key={part.by}
            style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <PartHeading number={index + 1} count={partCount} part={part} />
            <OrderRows
              rows={result.placed.map((entry) => ({
                id: entry.run.id,
                right: entry.right
              }))}
              runById={runById}
            />
            <Done>
              {result.score}/{result.placed.length} in the right place
            </Done>
            <Note>The right order:</Note>
            {result.answer.map((entry, place) => (
              <Note key={entry.run.id} color="#cbd5e1">
                {place + 1}. {entry.run.name}:{' '}
                {entry.value.toLocaleString('en-US')} {part.unit}
              </Note>
            ))}
          </div>
        )
      })}
      {state?.done && partCount > 1 && (
        <Done>
          Total: {state.score}/{state.total} in the right place
        </Done>
      )}
      {!state?.done && current < partCount && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <PartHeading
            number={current + 1}
            count={partCount}
            part={game.parts[current]}
          />
          <Note>
            Top of the list = {game.parts[current].label.replace(' first', '')}.
          </Note>
          <OrderRows
            rows={order.map((id) => ({ id, right: null }))}
            runById={runById}
            onMove={move}
          />
          <button
            type="button"
            disabled={isChecking}
            style={{ ...buttonStyle(true), opacity: isChecking ? 0.45 : 1 }}
            onClick={() => round2.guess([...order])}>
            {partCount > 1
              ? `Submit part ${current + 1} (one try)`
              : 'Submit (one try)'}
          </button>
        </div>
      )}
    </>
  )
}
