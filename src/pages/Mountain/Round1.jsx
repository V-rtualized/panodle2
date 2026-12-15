import React, { useCallback } from 'react'
import { api } from '../../services/api'
import { MAX_GUESSES } from '../../constants/gameConfig'
import GuessInput from './GuessInput'
import GuessGrid, { statusColor } from './GuessGrid'

const LEGEND = [
  { label: 'Match', status: 'correct' },
  { label: 'No match', status: 'incorrect' },
  { label: 'Arrow: the answer is higher or lower', status: 'higher' }
]

const Legend = () => (
  <div
    style={{
      display: 'flex',
      flexWrap: 'wrap',
      gap: '4px 12px',
      fontSize: 11,
      color: '#94a3b8'
    }}>
    {LEGEND.map(({ label, status }) => (
      <span
        key={status}
        style={{ display: 'flex', gap: 5, alignItems: 'center' }}>
        <span
          style={{
            width: 10,
            height: 10,
            borderRadius: 3,
            background: statusColor(status).to
          }}
        />
        {label}
      </span>
    ))}
  </div>
)

/**
 * The end of round 1. After a loss it names the day's run once the server
 * has sent it (answer is null until then).
 */
export const Round1Result = ({ won, guessCount, answer = null }) => (
  <div
    style={{
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 12,
      padding: '12px 14px',
      borderRadius: 12,
      background: won
        ? 'linear-gradient(135deg, #059669 0%, #10b981 100%)'
        : 'linear-gradient(135deg, #b91c1c 0%, #ef4444 100%)',
      color: '#ffffff',
      fontWeight: 800
    }}>
    <span>
      {won
        ? `Found in ${guessCount} ${guessCount === 1 ? 'guess' : 'guesses'}!`
        : answer
          ? `Out of guesses. It was ${answer.name}.`
          : 'Out of guesses.'}
    </span>
  </div>
)

/**
 * Round 1: find the day's run in MAX_GUESSES guesses from the eight hints.
 * gameState comes from useGameState; the map reads the same guesses.
 * answer is the day's run after a loss (from useRound1Answer), else null.
 * With inputAtBottom (phones) the guess box is last, under the guesses,
 * and the newest guess is next to it.
 */
const Round1 = ({
  date,
  runs,
  gameState,
  notice,
  onHoverRun,
  onFocusRun,
  inputAtBottom,
  answer
}) => {
  const { guesses, gameOver, won, addGuess, isRecalculating } = gameState
  const guessedIds = new Set(guesses.map((guess) => guess.guess.id))

  const guess = useCallback(
    async (runId) => {
      if (gameOver || guesses.length >= MAX_GUESSES) return
      try {
        const response = await api.checkGuess(runId, date)
        if (response.success) addGuess(response)
      } catch (err) {
        console.error('Error submitting guess:', err)
      }
    },
    [gameOver, guesses.length, addGuess, date]
  )

  const entry = gameOver ? (
    <Round1Result won={won} guessCount={guesses.length} answer={answer} />
  ) : (
    <GuessInput
      runs={runs}
      excludedIds={guessedIds}
      onGuess={guess}
      showSuggestions
      disabled={isRecalculating}
    />
  )

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'baseline'
        }}>
        <div style={{ fontSize: 13, color: '#cbd5e1' }}>
          Each guess gives eight hints.
        </div>
        <div style={{ fontSize: 13, fontWeight: 700, color: '#e2e8f0' }}>
          {guesses.length}/{MAX_GUESSES}
        </div>
      </div>
      {!inputAtBottom && entry}
      <GuessGrid
        guesses={guesses}
        newestLast={inputAtBottom}
        onHover={onHoverRun}
        onFocus={onFocusRun}
      />
      {guesses.length > 0 && <Legend />}
      {notice && <div style={{ fontSize: 11, color: '#64748b' }}>{notice}</div>}
      {inputAtBottom && entry}
    </div>
  )
}

export default Round1
