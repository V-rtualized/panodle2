import React, { useCallback, useState, useEffect } from 'react'
import { api } from '../../../services/api'
import { useDailyPuzzle } from '../../../hooks/useDailyPuzzle'
import { useGameState } from '../../../hooks/useGameState'
import { useStats } from '../../../hooks/useStats'
import { getTodayMST } from '../../../utils/dateUtils'
import { MAX_GUESSES } from '../../../constants/gameConfig'
import GameCompleteModal from '../../../components/GameCompleteModal'
import { generateShareText } from '../../../utils/shareUtils'
import GameHeader from './GameHeader'
import InputSection from './InputSection'
import StatLabels from './StatLabels'
import GuessesList from './GuessesList'
import Legend from './Legend'
import LoadingScreen from '../../../components/LoadingScreen'
import ErrorScreen from '../../../components/ErrorScreen'
import MountainDaily from '../../Mountain/MountainDaily'

/** The original daily page, for days before the mountain game. */
const ClassicDaily = ({ date, puzzle }) => {
  const { recordWin, recordLoss } = useStats()
  const [showModal, setShowModal] = useState(false)
  const [usedMap, setUsedMap] = useState(false)

  const handleGameComplete = useCallback(
    (won, guessCount) => {
      if (won) {
        recordWin(guessCount, date)
      } else {
        recordLoss(date)
      }
      if (date === getTodayMST()) {
        setTimeout(() => setShowModal(true), 500)
      }
    },
    [recordWin, recordLoss, date]
  )

  const gameState = useGameState(MAX_GUESSES, date, handleGameComplete)

  useEffect(() => {
    setShowModal(false)
    setUsedMap(false)
  }, [date])

  useEffect(() => {
    if (gameState.gameOver && date === getTodayMST()) {
      setTimeout(() => setShowModal(true), 500)
    }
  }, [gameState.gameOver, date])

  // Generate share text
  const shareText = generateShareText(
    gameState.won,
    gameState.guesses.length,
    MAX_GUESSES,
    gameState.guesses,
    date,
    usedMap
  )

  const handleMapOpen = useCallback(() => {
    setUsedMap(true)
  }, [])

  const handleGuess = useCallback(
    async (runId) => {
      if (gameState.gameOver || gameState.guesses.length >= MAX_GUESSES) return

      try {
        const response = await api.checkGuess(runId, date)

        if (response.success) {
          gameState.addGuess(response)
        }
      } catch (err) {
        console.error('Error submitting guess:', err)
      }
    },
    [gameState.gameOver, gameState.guesses.length, gameState.addGuess, date]
  )

  return (
    <>
      <GameHeader
        lastGuess={gameState.guesses.length > 0 ? gameState.guesses[0] : null}
        date={date}
      />

      <div
        style={{
          maxWidth: '1000px',
          margin: '-40px auto 60px',
          padding: '0 20px',
          position: 'relative',
          zIndex: 2
        }}>
        <InputSection
          gameOver={gameState.gameOver}
          won={gameState.won}
          guesses={gameState.guesses}
          maxGuesses={MAX_GUESSES}
          onGuess={handleGuess}
          date={date}
          currentQuery={gameState.currentQuery}
          onQueryChange={gameState.setCurrentQuery}
          onMapOpen={handleMapOpen}
        />

        <StatLabels categoryLabel={puzzle.categoryLabel} />

        <GuessesList
          guesses={gameState.guesses}
          categoryLabel={puzzle.categoryLabel}
        />

        <Legend />

        {puzzle.notice && (
          <p
            style={{
              marginTop: '16px',
              textAlign: 'center',
              fontSize: '13px',
              fontFamily: '"Inter", sans-serif',
              color: '#94a3b8'
            }}>
            {puzzle.notice}
          </p>
        )}
      </div>

      {/* Game Complete Modal */}
      <GameCompleteModal
        isOpen={showModal && gameState.gameOver}
        won={gameState.won}
        guessCount={gameState.guesses.length}
        shareText={shareText}
        onClose={() => setShowModal(false)}
      />
    </>
  )
}

/** The daily game for a date, in the layout its run list uses. */
const Daily = ({ date }) => {
  const { puzzle, loading, error } = useDailyPuzzle(date)
  if (loading) return <LoadingScreen />
  if (error) return <ErrorScreen message={error} />
  if (puzzle.layout === 'mountain') {
    return <MountainDaily date={date} puzzle={puzzle} />
  }
  return <ClassicDaily date={date} puzzle={puzzle} />
}

export default Daily
