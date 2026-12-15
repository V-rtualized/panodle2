import React, { useCallback, useEffect, useRef, useState } from 'react'
import { api } from '../../services/api'
import { formatDate } from '../../utils/dateUtils'
import Round2 from '../Mountain/Round2'
import { HigherLowerSummary } from '../Mountain/HigherLowerRound'

// How long the score shows before the list of rounds, as in the game.
const RESULT_PAUSE_MS = 1500

/** The preview key, from the address after # (never sent to the server). */
const keyFromAddress = () =>
  new window.URLSearchParams(window.location.hash.slice(1)).get('key')

/**
 * Round 2 picks kept in memory only: nothing goes to this browser's
 * storage, the stats or a leaderboard. The server checks them as usual.
 */
const useMemoryRound2 = (date, game, previewKey) => {
  const [guesses, setGuesses] = useState([])
  const [state, setState] = useState(null)

  useEffect(() => {
    if (!game) return undefined
    let cancelled = false
    api
      .checkRound2(date, guesses, false, previewKey)
      .then((response) => !cancelled && response.success && setState(response))
      .catch((err) => console.error('Round 2 check failed:', err))
    return () => {
      cancelled = true
    }
  }, [date, game, guesses, previewKey])

  const guess = useCallback(
    (value) => setGuesses((previous) => [...previous, value]),
    []
  )
  const reset = useCallback(() => {
    setGuesses([])
    setState(null)
  }, [])
  return {
    guesses,
    state,
    isOver: Boolean(state?.done),
    secondsLeft: null,
    guess,
    stop: () => {},
    reset
  }
}

const buttonStyle = {
  alignSelf: 'flex-start',
  padding: '8px 16px',
  border: 'none',
  borderRadius: 10,
  background: '#2563eb',
  color: '#ffffff',
  font: 'inherit',
  fontWeight: 700,
  cursor: 'pointer'
}

/**
 * A private preview of a day's round 2, also before the day is out, for
 * the person with the preview key: /game/preview/YYYY-MM-DD#key=...
 * Nothing is saved and nothing goes to a leaderboard.
 */
const PreviewRound2 = ({ date }) => {
  const [previewKey] = useState(keyFromAddress)
  const [game, setGame] = useState(null)
  const [runs, setRuns] = useState([])
  const [error, setError] = useState(null)
  const [attempt, setAttempt] = useState(0)
  const [showList, setShowList] = useState(false)
  const round2 = useMemoryRound2(date, game, previewKey)

  useEffect(() => {
    api
      .getRound2(date, previewKey)
      .then((response) => {
        if (!response.game) setError('There is no round 2 on this day.')
        setGame(response.game)
      })
      .catch(() => setError('This preview link does not work for that day.'))
    api
      .getAllRuns(date)
      .then((response) => setRuns(response.data ?? []))
      .catch(() => setRuns([]))
  }, [date, previewKey])

  const listTimer = useRef(null)
  useEffect(() => () => clearTimeout(listTimer.current), [])
  const onFinished = useCallback(() => {
    clearTimeout(listTimer.current)
    listTimer.current = setTimeout(() => setShowList(true), RESULT_PAUSE_MS)
  }, [])
  const playAgain = () => {
    clearTimeout(listTimer.current)
    round2.reset()
    setShowList(false)
    setAttempt((n) => n + 1)
  }

  return (
    <div
      style={{
        maxWidth: 520,
        margin: '0 auto',
        padding: '18px 14px',
        display: 'flex',
        flexDirection: 'column',
        gap: 14,
        color: '#ffffff'
      }}>
      <div>
        <div style={{ fontSize: 20, fontWeight: 800 }}>
          Round 2 preview: {formatDate(date)}
        </div>
        <div style={{ fontSize: 13, color: '#94a3b8' }}>
          For testing only. Nothing is saved and no score is sent.
        </div>
        {game?.subtitle && (
          <div style={{ fontSize: 14, color: '#cbd5e1', marginTop: 6 }}>
            {game.subtitle}
          </div>
        )}
      </div>
      {error && <div style={{ color: '#fca5a5' }}>{error}</div>}
      {game && !showList && (
        <Round2
          key={attempt}
          date={date}
          game={game}
          round2={round2}
          runs={runs}
          showSuggestions={game.suggestions}
          inputAtBottom={false}
          onFinished={onFinished}
        />
      )}
      {game && showList && (
        <>
          <div style={{ fontWeight: 800, fontSize: 17, color: '#34d399' }}>
            Round 2: {round2.state?.right}/{round2.state?.total} right
          </div>
          <HigherLowerSummary state={round2.state} />
        </>
      )}
      {(showList || (round2.isOver && game?.type !== 'higherLower')) && (
        <button type="button" style={buttonStyle} onClick={playAgain}>
          Play again
        </button>
      )}
    </div>
  )
}

export default PreviewRound2
