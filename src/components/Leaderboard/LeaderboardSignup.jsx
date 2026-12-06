import React, { useState } from 'react'
import { api } from '../../services/api'
import {
  tokenFor,
  useLeaderboardChoice
} from '../../services/leaderboardChoice'

export const buttonStyle = (primary) => ({
  padding: '10px 18px',
  border: 'none',
  borderRadius: 999,
  cursor: 'pointer',
  font: 'inherit',
  fontWeight: 800,
  background: primary
    ? 'linear-gradient(135deg, #2563eb 0%, #3b82f6 100%)'
    : '#334155',
  color: '#ffffff'
})

/**
 * Asks for a leaderboard name and saves it on the server. Names are
 * unique, so a taken name asks again. onDone runs after a save.
 */
export const NameForm = ({ onDone, submitLabel = 'Join' }) => {
  const [choice, setChoice] = useLeaderboardChoice()
  const [name, setName] = useState(choice?.name ?? '')
  const [error, setError] = useState(null)
  const [isSaving, setIsSaving] = useState(false)

  const save = async (event) => {
    event.preventDefault()
    const token = tokenFor(choice)
    setIsSaving(true)
    setError(null)
    try {
      const response = await api.setPlayerName(name, token)
      if (!response.success) {
        setError(response.error)
        return
      }
      setChoice({ joined: true, token, name: response.name })
      onDone?.()
    } catch {
      setError('Could not reach the server. Try again.')
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <form
      onSubmit={save}
      style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      <div style={{ display: 'flex', gap: 8 }}>
        <input
          type="text"
          value={name}
          maxLength={20}
          autoFocus
          placeholder="Your name"
          onChange={(event) => setName(event.target.value)}
          style={{
            flex: 1,
            minWidth: 0,
            padding: '10px 14px',
            borderRadius: 999,
            border: '2px solid #475569',
            background: '#1e293b',
            color: '#e2e8f0',
            font: 'inherit',
            fontWeight: 700
          }}
        />
        <button
          type="submit"
          disabled={isSaving || !name.trim()}
          style={buttonStyle(true)}>
          {isSaving ? 'Saving...' : submitLabel}
        </button>
      </div>
      {error && <div style={{ fontSize: 13, color: '#fca5a5' }}>{error}</div>}
    </form>
  )
}

/**
 * The first-visit question: join the leaderboard or not. The answer is
 * kept in this browser and can be changed at the bottom of Stats.
 */
const LeaderboardSignup = ({ onDone }) => {
  const [choice, setChoice] = useLeaderboardChoice()
  const [wantsToJoin, setWantsToJoin] = useState(false)
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <div
        style={{
          fontFamily: '"Outfit", sans-serif',
          fontSize: 24,
          fontWeight: 800,
          color: '#e2e8f0'
        }}>
        Join the leaderboard?
      </div>
      <div style={{ fontSize: 14, color: '#cbd5e1', lineHeight: 1.5 }}>
        Each round has a daily leaderboard. If you join, your results go on it
        under a name you choose. You can change this at the bottom of Stats.
      </div>
      {wantsToJoin ? (
        <NameForm onDone={onDone} />
      ) : (
        <div style={{ display: 'flex', gap: 8, justifyContent: 'center' }}>
          <button
            type="button"
            style={buttonStyle(true)}
            onClick={() => setWantsToJoin(true)}>
            Yes, join
          </button>
          <button
            type="button"
            style={buttonStyle(false)}
            onClick={() => {
              setChoice({ ...choice, joined: false, token: tokenFor(choice) })
              onDone?.()
            }}>
            No thanks
          </button>
        </div>
      )}
    </div>
  )
}

export default LeaderboardSignup
