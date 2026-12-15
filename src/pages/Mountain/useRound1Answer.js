import { useEffect, useState } from 'react'
import { api } from '../../services/api'

// The answers fetched so far, by date, so a lost round asks only once.
const answers = new Map()

/**
 * The day's round 1 run once the round is lost, else null. The server
 * checks the guesses first, so the answer never comes before the loss.
 */
export const useRound1Answer = (date, gameState) => {
  const { guesses, gameOver, won, isRecalculating } = gameState
  const isLost = gameOver && !won && !isRecalculating && guesses.length > 0
  const [answer, setAnswer] = useState(() => answers.get(date) ?? null)

  // Guesses are newest first; the server takes them oldest first.
  const guessIds = isLost
    ? JSON.stringify(guesses.map((guess) => guess.guess.id).reverse())
    : ''

  useEffect(() => {
    if (!guessIds) {
      setAnswer(null)
      return undefined
    }
    if (answers.has(date)) {
      setAnswer(answers.get(date))
      return undefined
    }
    let isCurrent = true
    api
      .getRound1Answer(date, JSON.parse(guessIds))
      .then((response) => {
        if (!response.success) return
        answers.set(date, response.answer)
        if (isCurrent) setAnswer(response.answer)
      })
      .catch((err) => console.error('Error fetching the answer:', err))
    return () => {
      isCurrent = false
    }
  }, [date, guessIds])

  return answer
}
