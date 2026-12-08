import React, { useCallback, useMemo, useState } from 'react'
import { X } from 'lucide-react'
import TerrainViewer from '../Trails/TerrainViewer'
import { useMountainData } from '../Mountain/useMountainData'
import { HintHeader, RunDataRow } from '../Mountain/GuessGrid'
import { getTodayMST } from '../../utils/dateUtils'
import { colors, typography } from '../../constants/theme'

const NAVIGATION_HEIGHT = 41
const CARD_WIDTH = 560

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

/** The selected run's name and its Panodle data, over the bottom of the map. */
const RunCard = ({ run, onClose }) => (
  <div
    style={{
      position: 'absolute',
      left: '50%',
      bottom: 16,
      transform: 'translateX(-50%)',
      width: `min(${CARD_WIDTH}px, calc(100% - 24px))`,
      boxSizing: 'border-box',
      padding: '10px 12px 12px',
      borderRadius: 14,
      background: 'rgba(15, 23, 42, 0.92)',
      border: '1px solid rgba(148, 163, 184, 0.25)',
      display: 'flex',
      flexDirection: 'column',
      gap: 8
    }}>
    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
      <span
        style={{ flex: 1, fontSize: 16, fontWeight: 800, color: '#e2e8f0' }}>
        {run.name}
      </span>
      <button
        type="button"
        aria-label="Close"
        onClick={onClose}
        style={{
          display: 'flex',
          padding: 4,
          border: 'none',
          borderRadius: 8,
          background: 'transparent',
          color: '#94a3b8',
          cursor: 'pointer'
        }}>
        <X size={18} />
      </button>
    </div>
    <HintHeader />
    <RunDataRow run={run} />
  </div>
)

/**
 * The whole mountain with every run of today's run list in colour. A click
 * on a run shows its Panodle data (the same eight hints as a guess). No tab
 * links here; the address is /map.
 */
const MapPage = () => {
  const { data, error } = useMountainData(getTodayMST())
  const [selectedId, setSelectedId] = useState(null)
  const runById = useMemo(
    () => new Map((data?.runs ?? []).map((run) => [run.id, run])),
    [data]
  )
  const selectRun = useCallback(
    (key) => setSelectedId(key.replace(/^run:/, '')),
    []
  )
  const game = useMemo(
    () =>
      data && {
        gameRuns: data.gameRuns,
        litKeys: data.gameRuns.map((run) => run.key),
        markedKeys: [],
        selectedKey: selectedId ? `run:${selectedId}` : null,
        onSelectRun: selectRun
      },
    [data, selectedId, selectRun]
  )
  const selected = runById.get(selectedId)

  return (
    <div
      style={{
        height: `calc(100vh - ${NAVIGATION_HEIGHT}px)`,
        background: colors.bgDark,
        fontFamily: typography.fontFamily.sans,
        position: 'relative'
      }}>
      {error && <StatusMessage>{error}</StatusMessage>}
      {!error && !data && <StatusMessage>Loading mountain...</StatusMessage>}
      {data && <TerrainViewer terrain={data.terrain} game={game} />}
      {selected && (
        <RunCard run={selected} onClose={() => setSelectedId(null)} />
      )}
    </div>
  )
}

export default MapPage
