import React, { useEffect, useMemo, useState } from 'react'
import { buttonStyle } from '../../components/Leaderboard/LeaderboardSignup'
import { DifficultyIcon } from '../../utils/difficultyUtils'

// A group's difficulty is its place in the schedule: 0 is the easiest.
export const GROUP_DIFFICULTIES = ['Green', 'Blue', 'Black', 'Double Black']
const GROUP_COLOURS = ['#15803d', '#1d4ed8', '#0b1120', '#6b21a8']

const tryKey = (ids) => [...ids].sort().join(',')

// The guess that uses a hint (see api/game/round2/groups.js).
const HINT_GUESS = 'hint'

const shuffled = (items) => {
  const next = [...items]
  for (let i = next.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[next[i], next[j]] = [next[j], next[i]]
  }
  return next
}

/** A found (or, at the end, missed) group: a bar in its difficulty colour. */
const GroupBar = ({ group, isMissed }) => (
  <div
    style={{
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      gap: 4,
      padding: '10px 12px',
      borderRadius: 10,
      background: GROUP_COLOURS[group.difficulty],
      border: '1px solid rgba(255, 255, 255, 0.18)',
      opacity: isMissed ? 0.6 : 1,
      textAlign: 'center'
    }}>
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: 6,
        fontWeight: 800,
        fontSize: 14,
        textTransform: 'uppercase',
        letterSpacing: 0.5
      }}>
      <DifficultyIcon
        difficulty={GROUP_DIFFICULTIES[group.difficulty]}
        size={12}
      />
      {group.label}
    </div>
    {group.unscored && (
      <div style={{ fontSize: 11, fontWeight: 700, color: '#cbd5e1' }}>
        Found after the score (unscored)
      </div>
    )}
    <div style={{ fontSize: 13, color: '#e2e8f0' }}>
      {group.runs.map((run) => run.name).join(', ')}
    </div>
  </div>
)

/** A hint the player used, for a group not found yet. */
const HintLine = ({ hint }) => (
  <div
    style={{
      display: 'flex',
      alignItems: 'center',
      gap: 8,
      padding: '8px 12px',
      borderRadius: 10,
      background: 'rgba(51, 65, 85, 0.55)',
      borderLeft: `4px solid ${GROUP_COLOURS[hint.difficulty]}`,
      fontSize: 13
    }}>
    <DifficultyIcon
      difficulty={GROUP_DIFFICULTIES[hint.difficulty]}
      size={12}
    />
    <span style={{ color: '#94a3b8', fontWeight: 700 }}>
      {GROUP_DIFFICULTIES[hint.difficulty]} hint:
    </span>
    <span style={{ fontWeight: 800 }}>{hint.hint}</span>
  </div>
)

const Tile = ({ run, isSelected, onClick, disabled }) => (
  <button
    type="button"
    onClick={onClick}
    disabled={disabled}
    aria-pressed={isSelected}
    style={{
      minHeight: 58,
      padding: '6px 4px',
      border: 'none',
      borderRadius: 10,
      font: 'inherit',
      // Small enough on a phone that one word fits on one line.
      fontSize: 'clamp(11px, 3.1vw, 13px)',
      fontWeight: 800,
      lineHeight: 1.2,
      cursor: disabled ? 'default' : 'pointer',
      background: isSelected ? '#e2e8f0' : 'rgba(51, 65, 85, 0.85)',
      color: isSelected ? '#0f172a' : '#ffffff'
    }}>
    {run.name}
  </button>
)

const MistakeDots = ({ left, total }) => (
  <div
    style={{
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 6,
      fontSize: 13,
      color: '#94a3b8'
    }}>
    Mistakes left:
    {Array.from({ length: total }, (_, index) => (
      <span
        key={index}
        style={{
          width: 12,
          height: 12,
          borderRadius: '50%',
          background: index < left ? '#94a3b8' : 'transparent',
          border: '1px solid #64748b'
        }}
      />
    ))}
  </div>
)

const plural = (count, one, many) => `${count} ${count === 1 ? one : many}`

/** The line under the grid at the end, and when the mistakes run out. */
const scoreText = (state, groupCount) =>
  state.won
    ? `You found every group with ${
        state.mistakes === 0
          ? 'no mistakes'
          : plural(state.mistakes, 'mistake', 'mistakes')
      }!`
    : `Out of mistakes. Your score: ${state.scoredFound}/${groupCount} groups.`

/**
 * Groups: sort the runs into groups of four.
 * A hint unlocks when 4, 2 and 1 mistakes are left; using one shows the hint of the
 * easiest group not found or hinted yet. With one mistake left, the
 * player is told to try a hint when they have one. Select four runs and submit;
 * a wrong try is a mistake, and three runs of one group show "One away".
 * Found groups show as bars in their difficulty colour (Green easiest,
 * Double Black hardest). A try already made is not sent again.
 * When the mistakes run out, the score is fixed. The player then chooses:
 * keep going (unscored), or show the answers (the round ends).
 */
const GroupsRound = ({ game, round2 }) => {
  const state = round2.state
  const solvedIds = useMemo(
    () =>
      new Set(
        (state?.solved ?? []).flatMap((group) =>
          group.runs.map((run) => run.id)
        )
      ),
    [state]
  )
  const [order, setOrder] = useState(() => game.runs.map((run) => run.id))
  const [selected, setSelected] = useState([])
  const [message, setMessage] = useState(null)
  const [keepGoing, setKeepGoing] = useState(false)
  useEffect(() => setOrder(game.runs.map((run) => run.id)), [game])

  // Runs of a found group leave the grid, and the selection.
  useEffect(
    () => setSelected((ids) => ids.filter((id) => !solvedIds.has(id))),
    [solvedIds]
  )

  // The server's word on the newest try.
  const seenCount = state?.seenCount ?? 0
  useEffect(() => {
    if (state?.oneAway) setMessage('One away...')
  }, [seenCount, state?.oneAway])

  const runById = new Map(game.runs.map((run) => [run.id, run]))
  const isOver = round2.isOver
  const isOutOfMistakes = Boolean(state?.outOfMistakes)
  // A found group after the score means the player chose to keep going.
  const isUnscored =
    isOutOfMistakes &&
    (keepGoing || (state?.solved ?? []).some((group) => group.unscored))
  const isChoosing = isOutOfMistakes && !isUnscored && !isOver
  const open = order.filter((id) => !solvedIds.has(id))
  const hintsToUse = state?.hintsToUse ?? 0
  const solvedLevels = new Set(
    (state?.solved ?? []).map((group) => group.difficulty)
  )
  const openHints = (state?.hints ?? []).filter(
    (hint) => !solvedLevels.has(hint.difficulty)
  )
  // Groups no hint covers yet: when none are left, no more hints come.
  const moreHints =
    (state?.hints?.length ?? 0) + solvedLevels.size < game.groupCount
  const isLastMistake =
    !isUnscored && !isOutOfMistakes && state?.mistakesLeft === 1
  const triedKeys = new Set(
    round2.guesses.filter(Array.isArray).map((ids) => tryKey(ids))
  )

  const toggle = (id) => {
    setMessage(null)
    setSelected((ids) =>
      ids.includes(id)
        ? ids.filter((other) => other !== id)
        : ids.length < game.groupSize
          ? [...ids, id]
          : ids
    )
  }

  const submit = () => {
    if (triedKeys.has(tryKey(selected))) {
      setMessage('Already guessed!')
      return
    }
    setMessage(null)
    round2.guess([...selected])
  }

  const takeHint = () => {
    setMessage(null)
    round2.guess(HINT_GUESS)
  }

  const showAnswersButton = (
    <button type="button" onClick={round2.stop} style={buttonStyle(false)}>
      Show answers
    </button>
  )
  const canSubmit = !isOver && selected.length === game.groupSize
  return (
    <>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
        {(state?.solved ?? []).map((group) => (
          <GroupBar key={group.label} group={group} />
        ))}
        {(state?.unsolved ?? []).map((group) => (
          <GroupBar key={group.label} group={group} isMissed />
        ))}
      </div>
      {isChoosing && (
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: 10,
            textAlign: 'center'
          }}>
          <div style={{ fontWeight: 800, color: '#fca5a5' }}>
            {scoreText(state, game.groupCount)}
          </div>
          <div style={{ fontSize: 13, color: '#94a3b8' }}>
            Your score is saved. You can keep going for fun, or see the answers.
            {hintsToUse > 0 &&
              ` You have ${plural(hintsToUse, 'hint', 'hints')} to use if you keep going.`}
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button
              type="button"
              onClick={() => setKeepGoing(true)}
              style={buttonStyle(true)}>
              Keep going (unscored)
            </button>
            {showAnswersButton}
          </div>
        </div>
      )}
      {!isOver && !isChoosing && (
        <>
          {openHints.length > 0 && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              {openHints.map((hint) => (
                <HintLine key={hint.difficulty} hint={hint} />
              ))}
            </div>
          )}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(4, minmax(0, 1fr))',
              gap: 6
            }}>
            {open.map((id) => (
              <Tile
                key={id}
                run={runById.get(id)}
                isSelected={selected.includes(id)}
                onClick={() => toggle(id)}
              />
            ))}
          </div>
          <div
            style={{
              minHeight: 20,
              textAlign: 'center',
              fontWeight: 800,
              color: '#fbbf24'
            }}>
            {message}
          </div>
          {isUnscored ? (
            <div
              style={{ textAlign: 'center', fontSize: 13, color: '#94a3b8' }}>
              Unscored. Your score: {state.scoredFound}/{game.groupCount}{' '}
              groups.
            </div>
          ) : (
            <MistakeDots
              left={state?.mistakesLeft ?? game.mistakes}
              total={game.mistakes}
            />
          )}
          {isLastMistake ? (
            <div
              style={{
                textAlign: 'center',
                fontSize: 13,
                fontWeight: 800,
                color: '#fca5a5'
              }}>
              {hintsToUse > 0
                ? `Last mistake! Try a hint before your next guess.`
                : 'Last mistake!'}
            </div>
          ) : (
            hintsToUse === 0 &&
            moreHints &&
            !isUnscored &&
            state?.mistakesToNextHint != null && (
              <div
                style={{
                  textAlign: 'center',
                  fontSize: 12,
                  color: '#64748b'
                }}>
                Next hint after{' '}
                {plural(
                  state.mistakesToNextHint,
                  'more mistake',
                  'more mistakes'
                )}
              </div>
            )
          )}
          <div
            style={{
              display: 'flex',
              justifyContent: 'center',
              gap: 8,
              flexWrap: 'wrap'
            }}>
            <button
              type="button"
              onClick={() => setOrder((ids) => shuffled(ids))}
              style={buttonStyle(false)}>
              Shuffle
            </button>
            <button
              type="button"
              disabled={selected.length === 0}
              onClick={() => {
                setSelected([])
                setMessage(null)
              }}
              style={{
                ...buttonStyle(false),
                opacity: selected.length === 0 ? 0.45 : 1
              }}>
              Deselect all
            </button>
            <button
              type="button"
              disabled={hintsToUse === 0}
              onClick={takeHint}
              style={{
                ...buttonStyle(isLastMistake && hintsToUse > 0),
                opacity: hintsToUse === 0 ? 0.45 : 1,
                cursor: hintsToUse === 0 ? 'default' : 'pointer'
              }}>
              {hintsToUse > 0 ? `Hint (${hintsToUse})` : 'Hint'}
            </button>
            <button
              type="button"
              disabled={!canSubmit}
              onClick={submit}
              style={{
                ...buttonStyle(true),
                opacity: canSubmit ? 1 : 0.45,
                cursor: canSubmit ? 'pointer' : 'default'
              }}>
              Submit
            </button>
            {isUnscored && showAnswersButton}
          </div>
          {(hintsToUse > 0 || (state?.hints?.length ?? 0) > 0) && (
            <div
              style={{ textAlign: 'center', fontSize: 12, color: '#94a3b8' }}>
              Hints are free to use and don't show on your score or the
              leaderboard
            </div>
          )}
        </>
      )}
      {state?.done && (
        <div
          style={{
            fontWeight: 800,
            color: state.won ? '#34d399' : '#fca5a5'
          }}>
          {scoreText(state, game.groupCount)}
        </div>
      )}
    </>
  )
}

export default GroupsRound
