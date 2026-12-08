import React, { useEffect, useState } from 'react'
import { api } from '../../services/api'
import { useLeaderboardChoice } from '../../services/leaderboardChoice'
import { useSettings } from '../../hooks/useSettings'
import BabyTag from './BabyTag'

export const formatSeconds = (seconds) =>
  `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`

/** The result text for one entry, by round type. */
export const formatResult = (result) => {
  if ('solved' in result) {
    return result.solved ? 'Solved' : `Gave up, ${result.words}/${result.total}`
  }
  if (result.gaveUp) return 'Gave up'
  if ('won' in result && !result.won) return 'X'
  if ('runs' in result && result.found < result.runs) {
    return `${result.found}/${result.runs} found`
  }
  if ('guesses' in result) {
    return `${result.guesses} ${result.guesses === 1 ? 'guess' : 'guesses'}`
  }
  if ('mistakes' in result) {
    const mistakes = `${result.mistakes} ${result.mistakes === 1 ? 'mistake' : 'mistakes'}`
    return result.found === result.total
      ? `${result.total}/${result.total}, ${mistakes}`
      : `${result.found}/${result.total} groups`
  }
  if ('metres' in result) return `${result.metres.toLocaleString('en-US')} m`
  return `${result.found}/${result.total}`
}

const Row = ({ entry }) => (
  <div
    style={{
      display: 'grid',
      gridTemplateColumns: '34px 1fr auto 44px',
      gap: 8,
      alignItems: 'center',
      padding: '6px 10px',
      borderRadius: 8,
      background: entry.isYou
        ? 'rgba(37, 99, 235, 0.35)'
        : 'rgba(51, 65, 85, 0.45)',
      fontSize: 13,
      color: '#e2e8f0'
    }}>
    <span style={{ fontWeight: 800, color: '#94a3b8' }}>{entry.rank}</span>
    <span
      style={{ fontWeight: 700, overflow: 'hidden', textOverflow: 'ellipsis' }}>
      {entry.name} {entry.baby && <BabyTag />}
    </span>
    <span style={{ fontWeight: 800 }}>{formatResult(entry.result)}</span>
    <span style={{ textAlign: 'right', color: '#94a3b8' }}>
      {formatSeconds(entry.seconds)}
    </span>
  </div>
)

/**
 * One round's board. refreshKey changes after this player's own result is
 * sent, so the board loads again with it.
 */
const Leaderboard = ({ date, round, refreshKey }) => {
  const [choice] = useLeaderboardChoice()
  const [settings, changeSetting] = useSettings()
  const { hideBabies } = settings
  const [state, setState] = useState({ status: 'loading' })
  const token = choice?.token

  useEffect(() => {
    let cancelled = false
    setState({ status: 'loading' })
    api
      .getLeaderboard(date, round, token, hideBabies)
      .then((response) => {
        if (cancelled) return
        if (!response.success)
          setState({ status: 'error', error: response.error })
        else setState({ status: 'ready', board: response.board })
      })
      .catch(
        () =>
          !cancelled &&
          setState({ status: 'error', error: 'Could not load the leaderboard' })
      )
    return () => {
      cancelled = true
    }
  }, [date, round, token, refreshKey, hideBabies])

  const note = (text) => (
    <div style={{ fontSize: 13, color: '#94a3b8' }}>{text}</div>
  )
  if (state.status === 'loading') return note('Loading leaderboard...')
  if (state.status === 'error') return note(state.error)
  const { board } = state
  if (!board) return note('This game has no leaderboard.')
  const youBelow = board.you && !board.entries.some((entry) => entry.isYou)

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          fontSize: 11,
          fontWeight: 800,
          letterSpacing: 1,
          textTransform: 'uppercase',
          color: '#94a3b8'
        }}>
        <span>Leaderboard</span>
        <label
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 5,
            cursor: 'pointer',
            textTransform: 'none',
            letterSpacing: 0
          }}>
          <input
            type="checkbox"
            checked={hideBabies}
            onChange={(event) =>
              changeSetting('hideBabies', event.target.checked)
            }
            style={{ margin: 0 }}
          />
          Hide babies
        </label>
        <span>{board.isOpen ? 'Live' : 'Final'}</span>
      </div>
      {board.entries.length === 0 && note('No results yet. Be the first!')}
      {board.entries.map((entry) => (
        <Row key={`${entry.rank}-${entry.name}`} entry={entry} />
      ))}
      {youBelow && (
        <>
          <div style={{ textAlign: 'center', color: '#64748b' }}>...</div>
          <Row entry={board.you} />
        </>
      )}
      {!choice?.joined &&
        board.isOpen &&
        note('Join the leaderboard in Stats to add your results.')}
    </div>
  )
}

export default Leaderboard
