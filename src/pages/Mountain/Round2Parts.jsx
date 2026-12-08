import React from 'react'
import { Check, X } from 'lucide-react'
import { DifficultyIcon } from '../../utils/difficultyUtils'

/** Shared pieces of the round 2 panels. */

// Tag looks: good (found, or on your trail), wrong (not a match), missed
// (an answer you did not find), end (a trail's first or last run), and
// plain (a trail guess: trail guesses are never right or wrong).
const TAG_BACKGROUNDS = {
  good: 'rgba(16, 185, 129, 0.85)',
  end: 'rgba(37, 99, 235, 0.85)',
  missed: 'transparent'
}

export const RunTag = ({ run, status }) => (
  <span
    style={{
      display: 'inline-flex',
      alignItems: 'center',
      gap: 5,
      padding: '4px 9px',
      borderRadius: 999,
      fontSize: 13,
      fontWeight: 700,
      background: TAG_BACKGROUNDS[status] ?? 'rgba(71, 85, 105, 0.7)',
      border:
        status === 'missed' ? '1px dashed #64748b' : '1px solid transparent',
      color: status === 'missed' ? '#94a3b8' : '#ffffff'
    }}>
    {status === 'good' && <Check size={13} strokeWidth={3} />}
    {status === 'wrong' && <X size={13} strokeWidth={3} />}
    <DifficultyIcon difficulty={run.difficulty} size={11} />
    {run.name}
  </span>
)

export const Tags = ({ children }) => (
  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>{children}</div>
)

export const Stat = ({ label, value }) => (
  <div style={{ textAlign: 'center' }}>
    <div style={{ fontSize: 22, fontWeight: 800, color: '#ffffff' }}>
      {value}
    </div>
    <div
      style={{
        fontSize: 11,
        color: '#94a3b8',
        textTransform: 'uppercase',
        letterSpacing: 0.5
      }}>
      {label}
    </div>
  </div>
)

export const Stats = ({ children }) => (
  <div
    style={{
      display: 'flex',
      justifyContent: 'space-around',
      padding: '8px 0',
      borderRadius: 12,
      background: 'rgba(51, 65, 85, 0.5)'
    }}>
    {children}
  </div>
)

/**
 * Guessed runs in the order to show: newest first, or oldest first when the
 * guess box is under them, so the newest is next to the box.
 */
export const inShowOrder = (ids, inputAtBottom) =>
  inputAtBottom ? ids : [...ids].reverse()

export const trailText = (runs) => runs.map((run) => run.name).join(' -> ')

export const countOf = (count, one, many) =>
  `${count} ${count === 1 ? one : many}`

/** The clock of a timed game, large so it is easy to see. */
export const Timer = ({ seconds }) => (
  <div style={{ textAlign: 'center' }}>
    <div
      style={{
        fontSize: 34,
        fontWeight: 800,
        lineHeight: 1.1,
        fontVariantNumeric: 'tabular-nums',
        color: seconds <= 30 ? '#f87171' : '#ffffff'
      }}>
      {`${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`}
    </div>
    <div
      style={{
        fontSize: 11,
        color: '#94a3b8',
        textTransform: 'uppercase',
        letterSpacing: 0.5
      }}>
      Time left
    </div>
  </div>
)

/** A whole number of metres, with thousands marked: 3,276 m. */
export const formatMetres = (metres) => `${metres.toLocaleString('en-US')} m`

/** A small, quiet button ("Stop now", "Give up"). */
export const SmallButton = ({ onClick, children }) => (
  <button
    type="button"
    onClick={onClick}
    style={{
      alignSelf: 'flex-end',
      padding: '4px 12px',
      border: '1px solid #475569',
      borderRadius: 999,
      background: 'transparent',
      color: '#94a3b8',
      font: 'inherit',
      fontSize: 12,
      cursor: 'pointer'
    }}>
    {children}
  </button>
)
