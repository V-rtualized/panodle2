import { loadGameState } from './storage'
import { savedStage } from '../pages/Mountain/useRoundFlow'

/**
 * True when this browser finished the date's round (1 or 2): round 1's
 * saved game is over, or the day reached its round 2 board (a win, a loss,
 * time up or "show answers"). The archive marks these off.
 */
export const isRoundDone = (date, round) =>
  round === 1
    ? Boolean(loadGameState(date)?.gameOver)
    : savedStage(date) === 'board2'
