import React, { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import TerrainViewer from './TerrainViewer'
import RunMapEditor from './runMap/RunMapEditor'
import { TRAIL_STYLES } from './terrain/buildTrailLines'
import { loadTerrain } from './terrain/loadTerrain'
import { NAME_COMPARISONS } from './nameComparison'
import { colors, typography } from '../../constants/theme'

const NAVIGATION_HEIGHT = 41

const StatusMessage = ({ children }) => (
  <div
    style={{
      height: '100%',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      fontSize: typography.fontSize.xl,
      color: colors.textSecondary
    }}>
    {children}
  </div>
)

const legendEntriesFor = (comparison) =>
  comparison
    ? comparison.map((entry) => ({
        label: entry.label,
        color: entry.color,
        width: 4,
        dashed: true
      }))
    : Object.values(TRAIL_STYLES)

const TrailLegend = ({ entries }) => (
  <div
    style={{
      position: 'absolute',
      top: 12,
      left: 16,
      display: 'flex',
      flexDirection: 'column',
      gap: 6,
      padding: '10px 12px',
      borderRadius: 8,
      background: 'rgba(15, 23, 42, 0.75)',
      fontSize: typography.fontSize.xs,
      color: colors.textSecondary,
      pointerEvents: 'none'
    }}>
    {entries.map((style) => (
      <div
        key={style.label}
        style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <span
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            padding: '4px 3px',
            borderRadius: 3,
            background: '#cbd5e1'
          }}>
          <span
            style={{
              width: 20,
              height: style.width + 1,
              borderRadius: 2,
              background: style.dashed
                ? `repeating-linear-gradient(90deg, ${style.color} 0 5px, transparent 5px 8px)`
                : style.color
            }}
          />
        </span>
        {style.label}
      </div>
    ))}
  </div>
)

const LabelsCheckbox = ({ checked, onChange }) => (
  <label
    style={{
      position: 'absolute',
      top: 12,
      right: 16,
      display: 'flex',
      alignItems: 'center',
      gap: 8,
      padding: '8px 12px',
      borderRadius: 8,
      background: 'rgba(15, 23, 42, 0.75)',
      fontSize: typography.fontSize.xs,
      color: colors.textSecondary,
      cursor: 'pointer',
      userSelect: 'none'
    }}>
    <input
      type="checkbox"
      checked={checked}
      onChange={(event) => onChange(event.target.checked)}
      style={{ margin: 0, cursor: 'pointer' }}
    />
    Labels
  </label>
)

const Trails = () => {
  const [terrain, setTerrain] = useState(null)
  const [error, setError] = useState(null)
  const [searchParams, setSearchParams] = useSearchParams()
  const comparison = NAME_COMPARISONS[searchParams.get('compare')] ?? null
  // Labels are on unless the address says ?labels=off. Hover names stay on.
  const showLabels = searchParams.get('labels') !== 'off'
  // ?edit=connections opens the run map editor; ?key= lets it save on the server.
  const isEditingRunMap = searchParams.get('edit') === 'connections'
  const changeShowLabels = (show) =>
    setSearchParams(
      (params) => {
        if (show) params.delete('labels')
        else params.set('labels', 'off')
        return params
      },
      { replace: true }
    )

  useEffect(() => {
    let cancelled = false
    loadTerrain()
      .then((loaded) => !cancelled && setTerrain(loaded))
      .catch((err) => !cancelled && setError(err.message))
    return () => {
      cancelled = true
    }
  }, [])

  return (
    <div
      style={{
        height: `calc(100vh - ${NAVIGATION_HEIGHT}px)`,
        background: colors.bgDark,
        fontFamily: typography.fontFamily.sans,
        position: 'relative'
      }}>
      {error && <StatusMessage>{error}</StatusMessage>}
      {!error && !terrain && <StatusMessage>Loading mountain...</StatusMessage>}
      {terrain && isEditingRunMap && (
        <RunMapEditor terrain={terrain} editKey={searchParams.get('key')} />
      )}
      {terrain && !isEditingRunMap && (
        <TerrainViewer
          terrain={terrain}
          comparison={comparison}
          showLabels={showLabels}
        />
      )}
      {terrain && !comparison && !isEditingRunMap && (
        <LabelsCheckbox checked={showLabels} onChange={changeShowLabels} />
      )}
      {terrain && <TrailLegend entries={legendEntriesFor(comparison)} />}
      {terrain && (
        <div
          style={{
            position: 'absolute',
            left: 16,
            bottom: 12,
            fontSize: typography.fontSize.xs,
            color: colors.textMuted,
            pointerEvents: 'none'
          }}>
          Elevation: {terrain.metadata.source}. Runs and lifts: ©{' '}
          {terrain.trails.source}
        </div>
      )}
    </div>
  )
}

export default Trails
