import React, { useLayoutEffect, useRef, useState } from 'react'
import { ArrowDown, ArrowUp, Check } from 'lucide-react'
import { COLORS } from '../../constants/theme'
import { DifficultyIcon } from '../../utils/difficultyUtils'

/**
 * The eight hints, in order (two rows of four). `key` is the field in the run and the comparison.
 * A no-break space keeps a number and its unit on one line.
 */
export const HINT_COLUMNS = [
  { key: 'lift', label: 'Lift' },
  { key: 'zone', label: 'Zone' },
  { key: 'difficulty', label: 'Difficulty' },
  { key: 'terrain', label: 'Terrain' },
  { key: 'length', label: 'Length', unit: '\u00a0m' },
  { key: 'max_slope', label: 'Max Slope', unit: '°' },
  { key: 'starting_elevation', label: 'Start Altitude', unit: '\u00a0m' },
  // The year the run opened; null when nobody knows.
  { key: 'year', label: 'Year', unknown: 'Unknown' }
]

// Two rows of four hints per guess; the header has the same two rows.
const GRID = {
  display: 'grid',
  gridTemplateColumns: 'repeat(4, minmax(0, 1fr))',
  gap: 4
}

// Higher and lower share one colour: the arrow gives the direction.
const NUMBER_HINT_COLOR = { from: '#d97706', to: '#f59e0b', border: '#b45309' }

// A run's data with no guess to compare it to (the /map page).
const PLAIN_COLOR = { from: '#334155', to: '#475569', border: '#1e293b' }

/** Cell colours for a hint status in the mountain game. */
export const statusColor = (status) => {
  if (status === 'plain') return PLAIN_COLOR
  if (status === 'higher' || status === 'lower') return NUMBER_HINT_COLOR
  return COLORS[status] ?? COLORS.incorrect
}

// Text in a cell never breaks inside a word. When a word is too wide, the
// font gets smaller, down to this size.
const MIN_FONT_SIZE = 7
const FONT_STEP = 0.5

/**
 * The largest font size, up to maxSize, at which the content fits the box
 * across. Lines still wrap between words. Measured again when the box
 * changes size or the content changes.
 */
const useFittedFontSize = (maxSize, content) => {
  const ref = useRef(null)
  const [fontSize, setFontSize] = useState(maxSize)
  useLayoutEffect(() => {
    const box = ref.current
    if (!box) return undefined
    const fit = () => {
      let size = maxSize
      box.style.fontSize = `${size}px`
      while (size > MIN_FONT_SIZE && box.scrollWidth > box.clientWidth) {
        size -= FONT_STEP
        box.style.fontSize = `${size}px`
      }
      setFontSize(size)
    }
    fit()
    const observer = new window.ResizeObserver(fit)
    observer.observe(box)
    return () => observer.disconnect()
  }, [maxSize, content])
  return [ref, fontSize]
}

const cellBackground = (status) => {
  const color = statusColor(status)
  return `linear-gradient(135deg, ${color.from} 0%, ${color.to} 100%)`
}

const HintCell = ({ column, run, status }) => {
  const value = run[column.key]
  const [ref, fontSize] = useFittedFontSize(11, `${value}${status}`)
  return (
    <div
      ref={ref}
      title={`${column.label}: ${value ?? 'unknown'}`}
      style={{
        minHeight: 38,
        padding: '4px 3px',
        borderRadius: 8,
        background: cellBackground(status),
        border: `2px solid ${statusColor(status).border}`,
        color: '#ffffff',
        fontSize,
        fontWeight: 700,
        lineHeight: 1.15,
        textAlign: 'center',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 2,
        overflow: 'hidden'
      }}>
      {column.key === 'difficulty' ? (
        <DifficultyIcon difficulty={value} size={14} />
      ) : (
        <span>
          {value != null
            ? value
            : value === null && column.unknown
              ? column.unknown
              : '?'}
          {value != null && column.unit}
        </span>
      )}
      {status === 'higher' && <ArrowUp size={13} strokeWidth={3} />}
      {status === 'lower' && <ArrowDown size={13} strokeWidth={3} />}
    </div>
  )
}

const HeaderCell = ({ label }) => {
  const [ref, fontSize] = useFittedFontSize(10, label)
  return (
    <div
      ref={ref}
      style={{
        fontSize,
        fontWeight: 700,
        letterSpacing: 0.5,
        textTransform: 'uppercase',
        textAlign: 'center',
        color: '#94a3b8',
        overflow: 'hidden'
      }}>
      {label}
    </div>
  )
}

export const HintHeader = () => (
  <div style={{ ...GRID, padding: '0 2px' }}>
    {HINT_COLUMNS.map((column) => (
      <HeaderCell key={column.key} label={column.label} />
    ))}
  </div>
)

/**
 * One guess: the run's name, then its hints in two rows. Pointing at the row marks
 * the run on the map; a click moves the map to it.
 */
const GuessRow = ({ guess, onHover, onFocus }) => (
  <div
    onMouseEnter={() => onHover(guess.guess.id)}
    onMouseLeave={() => onHover(null)}
    onClick={() => onFocus(guess.guess.id)}
    style={{ cursor: 'pointer' }}>
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: 6,
        margin: '0 2px 3px',
        fontSize: 14,
        fontWeight: 800,
        color: '#e2e8f0'
      }}>
      {guess.correct && <Check size={16} color="#34d399" strokeWidth={3} />}
      {guess.guess.name}
    </div>
    <div style={GRID}>
      {HINT_COLUMNS.map((column) => (
        <HintCell
          key={column.key}
          column={column}
          run={guess.guess}
          status={guess.comparison[column.key]}
        />
      ))}
    </div>
  </div>
)

/** A run's hints, with no comparison colours. */
export const RunDataRow = ({ run }) => (
  <div style={GRID}>
    {HINT_COLUMNS.map((column) => (
      <HintCell key={column.key} column={column} run={run} status="plain" />
    ))}
  </div>
)

/**
 * Guesses under one header row: newest first, or newest last when the
 * guess box is under the grid.
 */
const GuessGrid = ({ guesses, newestLast = false, onHover, onFocus }) =>
  guesses.length === 0 ? null : (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      <HintHeader />
      {(newestLast ? [...guesses].reverse() : guesses).map((guess) => (
        <GuessRow
          key={guess.guess.id}
          guess={guess}
          onHover={onHover}
          onFocus={onFocus}
        />
      ))}
    </div>
  )

export default GuessGrid
