import React, { useState } from 'react'
import { Baby } from 'lucide-react'

const pill = (background, color) => ({
  display: 'inline-flex',
  alignItems: 'center',
  gap: 5,
  padding: '4px 10px',
  border: 'none',
  borderRadius: 999,
  cursor: 'pointer',
  font: 'inherit',
  fontSize: 12,
  fontWeight: 800,
  background,
  color
})

/** In place of the button once baby mode is on. */
export const BabyOn = () => (
  <span
    title="Baby mode is on for this round"
    style={{ ...pill('#f9a8d4', '#831843'), cursor: 'default' }}>
    <Baby size={14} strokeWidth={2.5} />
    Baby
  </span>
)

/**
 * Turns on baby mode for one round: every run shows its colour and its name
 * on hover. It asks first, because it stays on for the rest of the round
 * and tags the round's leaderboard result.
 */
const BabyModeButton = ({ isOn, onTurnOn }) => {
  const [isAsking, setIsAsking] = useState(false)
  if (isOn) return <BabyOn />
  if (!isAsking) {
    return (
      <button
        type="button"
        style={pill('#334155', '#f9a8d4')}
        onClick={() => setIsAsking(true)}>
        <Baby size={14} strokeWidth={2.5} />
        Enable Baby Mode
      </button>
    )
  }
  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: 6,
        padding: 10,
        borderRadius: 10,
        background: 'rgba(249, 168, 212, 0.12)',
        border: '1px solid #f9a8d4',
        fontSize: 13,
        color: '#e2e8f0'
      }}>
      <span>
        Baby mode colours every run and shows its name when you point at it. It
        stays on for the rest of this round, and your leaderboard result gets a
        baby tag.
      </span>
      <div style={{ display: 'flex', gap: 6 }}>
        <button
          type="button"
          style={pill('#f9a8d4', '#831843')}
          onClick={() => {
            setIsAsking(false)
            onTurnOn()
          }}>
          Turn it on
        </button>
        <button
          type="button"
          style={pill('#334155', '#e2e8f0')}
          onClick={() => setIsAsking(false)}>
          Cancel
        </button>
      </div>
    </div>
  )
}

export default BabyModeButton
