import React from 'react'
import { Check, X } from 'lucide-react'
import { DifficultyIcon } from '../../utils/difficultyUtils'
import { Stat, Stats } from './Round2Parts'

const Note = ({ color = '#94a3b8', children }) => (
  <div style={{ fontSize: 13, color }}>{children}</div>
)

/** A value with its unit: 1,234 m, 32°, or a plain year (1997). */
const valueText = (value, unit) => {
  if (unit === 'year') return String(value)
  return `${value.toLocaleString('en-US')}${unit === '°' ? '°' : ` ${unit}`}`
}

/** A run to pick, as a large button. */
const PickButton = ({ run, disabled, onPick }) => (
  <button
    type="button"
    disabled={disabled}
    onClick={() => onPick(run.id)}
    style={{
      flex: '1 1 140px',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 8,
      minHeight: 64,
      padding: '12px 14px',
      border: '2px solid #475569',
      borderRadius: 14,
      background: 'rgba(51, 65, 85, 0.7)',
      color: '#ffffff',
      font: 'inherit',
      fontSize: 16,
      fontWeight: 800,
      cursor: disabled ? 'default' : 'pointer',
      opacity: disabled ? 0.45 : 1
    }}>
    <DifficultyIcon difficulty={run.difficulty} size={14} />
    {run.name}
  </button>
)

/** A round already picked: both runs with their values. */
const PickedRound = ({ result }) => (
  <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
    <div style={{ fontWeight: 800, color: '#e2e8f0' }}>
      Round {result.number}: {result.question}
    </div>
    {result.runs.map((run) => {
      const isWinner = run.id === result.winner
      const isPick = run.id === result.picked
      return (
        <div
          key={run.id}
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            padding: '6px 10px',
            borderRadius: 10,
            background: isWinner
              ? 'rgba(16, 185, 129, 0.35)'
              : isPick
                ? 'rgba(239, 68, 68, 0.3)'
                : 'rgba(51, 65, 85, 0.6)'
          }}>
          <DifficultyIcon difficulty={run.difficulty} size={12} />
          <span style={{ flex: 1, fontWeight: 700 }}>
            {run.name}
            {isPick && (
              <span style={{ fontWeight: 400, color: '#cbd5e1' }}>
                {' '}
                (your pick)
              </span>
            )}
          </span>
          <span style={{ fontWeight: 700, fontVariantNumeric: 'tabular-nums' }}>
            {valueText(run.value, result.unit)}
          </span>
          {isPick &&
            (result.right ? (
              <Check size={16} strokeWidth={3} color="#34d399" />
            ) : (
              <X size={16} strokeWidth={3} color="#f87171" />
            ))}
        </div>
      )
    })}
  </div>
)

/**
 * Higher or lower: three rounds of two runs; pick the one that is higher
 * (or lower) in that round's measure. The right run goes on to the next
 * round. The runs get closer each round. Score: picks right, out of 3.
 * This game shows on the whole page, with no map.
 */
const HigherLowerRound = ({ game, round2 }) => {
  const state = round2.state
  const results = state?.results ?? []
  const right = state?.right ?? 0
  const total = state?.total ?? game.rounds
  // While the server checks a pick, the next round waits.
  const isChecking = round2.guesses.length > results.length
  const current = state ? state.next : game.first
  return (
    <>
      <Stats>
        <Stat label="Right" value={`${right}/${total}`} />
        <Stat
          label="Round"
          value={`${Math.min(results.length + 1, total)}/${total}`}
        />
      </Stats>
      {results.map((result) => (
        <PickedRound key={result.number} result={result} />
      ))}
      {state?.done ? (
        <div style={{ fontWeight: 800, color: '#34d399' }}>
          You got {right} of {total} right.
        </div>
      ) : (
        current && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <div style={{ fontWeight: 800, color: '#e2e8f0' }}>
              Round {current.number} of {total}
            </div>
            <div style={{ fontSize: 18, fontWeight: 800 }}>
              {current.question}
            </div>
            <Note>
              These two are {current.gapText}.
              {current.number > 1 &&
                ' The right run from the last round stays.'}
            </Note>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
              {current.runs.map((run) => (
                <PickButton
                  key={run.id}
                  run={run}
                  disabled={isChecking}
                  onPick={round2.guess}
                />
              ))}
            </div>
          </div>
        )
      )}
    </>
  )
}

export default HigherLowerRound
