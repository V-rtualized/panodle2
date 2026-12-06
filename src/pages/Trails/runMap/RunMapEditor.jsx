import React from 'react'
import TerrainViewer from '../TerrainViewer'
import { TRAIL_STYLES } from '../terrain/buildTrailLines'
import { SAVE_STATUS, useRunMapEditor } from './useRunMapEditor'
import { colors, typography } from '../../../constants/theme'

const SAVE_MESSAGES = {
  [SAVE_STATUS.saved]: 'Saved',
  [SAVE_STATUS.saving]: 'Saving...',
  [SAVE_STATUS.failed]: 'Save failed',
  [SAVE_STATUS.browserOnly]: 'Saved in this browser only'
}

const colorOf = (entry) =>
  entry?.difficulty
    ? TRAIL_STYLES[entry.difficulty].color
    : TRAIL_STYLES.lift.color

const describe = (entry) =>
  entry?.difficulty ? `${entry.difficulty} run, ${entry.lift}` : 'Lift'

const buttonStyle = {
  padding: '6px 12px',
  border: 'none',
  borderRadius: 6,
  cursor: 'pointer',
  font: 'inherit',
  background: '#334155',
  color: colors.textPrimary
}

/**
 * One continuation: kept or added ones are solid, a removed suggestion is
 * faint and struck through. A click adds or removes it.
 */
const ContinuationChip = ({ entry, state, onClick }) => (
  <button
    type="button"
    onClick={onClick}
    title={state === 'removed' ? 'Add back' : 'Remove'}
    style={{
      display: 'inline-flex',
      alignItems: 'center',
      gap: 6,
      padding: '3px 8px',
      border: 'none',
      borderLeft: `4px solid ${colorOf(entry)}`,
      borderRadius: 4,
      cursor: 'pointer',
      font: 'inherit',
      background: state === 'removed' ? 'transparent' : '#e2e8f0',
      color: state === 'removed' ? colors.textMuted : '#0f172a',
      textDecoration: state === 'removed' ? 'line-through' : 'none'
    }}>
    {entry?.name}
    {state === 'added' && <span style={{ opacity: 0.6 }}>(added)</span>}
    <span style={{ opacity: 0.6 }}>{state === 'removed' ? '+' : '×'}</span>
  </button>
)

const EditorPanel = ({ editor }) => {
  const {
    order,
    index,
    currentKey,
    nameOf,
    suggestedKeys,
    continuationKeys,
    reviewed,
    saveStatus
  } = editor
  const current = nameOf(currentKey)
  const liftCount = order.filter((key) => key.startsWith('lift:')).length
  const isLift = currentKey.startsWith('lift:')
  const position = isLift
    ? `Lift ${index + 1} of ${liftCount}`
    : `Run ${index - liftCount + 1} of ${order.length - liftCount}`
  const kept = new Set(continuationKeys)
  const chips = [
    ...continuationKeys.map((key) => ({
      key,
      state: suggestedKeys.includes(key) ? 'kept' : 'added'
    })),
    ...suggestedKeys
      .filter((key) => !kept.has(key))
      .map((key) => ({ key, state: 'removed' }))
  ]

  return (
    <div
      style={{
        position: 'absolute',
        top: 12,
        right: 16,
        width: 320,
        maxWidth: 'calc(100% - 32px)',
        maxHeight: 'calc(100% - 64px)',
        overflowY: 'auto',
        display: 'flex',
        flexDirection: 'column',
        gap: 10,
        padding: 14,
        borderRadius: 10,
        background: 'rgba(15, 23, 42, 0.9)',
        fontSize: typography.fontSize.xs,
        color: colors.textSecondary
      }}>
      <div style={{ display: 'flex', justifyContent: 'space-between' }}>
        <span>{position}</span>
        <span>
          Checked {reviewed.size} of {order.length}
        </span>
      </div>
      <div>
        <div
          style={{
            fontSize: typography.fontSize.xl,
            fontWeight: 700,
            color: colors.textPrimary,
            borderLeft: `5px solid ${colorOf(current)}`,
            paddingLeft: 8
          }}>
          {current?.name} {reviewed.has(currentKey) && '✓'}
        </div>
        <div style={{ paddingLeft: 13 }}>{describe(current)}</div>
      </div>
      <div>
        <div style={{ marginBottom: 6, color: colors.textPrimary }}>
          {isLift ? 'From the top you can ski to' : 'Leads to'} (
          {continuationKeys.length})
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
          {chips.length === 0 && <span>Nothing yet</span>}
          {chips.map(({ key, state }) => (
            <ContinuationChip
              key={key}
              entry={nameOf(key)}
              state={state}
              onClick={() => editor.toggle(key)}
            />
          ))}
        </div>
      </div>
      <div style={{ color: colors.textMuted }}>
        Click a line on the map to add or remove it. A lift means every run from
        its top. Right-drag to pan.
      </div>
      <div style={{ display: 'flex', gap: 6 }}>
        <button
          type="button"
          style={buttonStyle}
          onClick={editor.previous}
          disabled={index === 0}>
          Previous
        </button>
        <button
          type="button"
          style={{ ...buttonStyle, background: '#2563eb', flex: 1 }}
          onClick={editor.next}>
          Looks right, next
        </button>
        <button type="button" style={buttonStyle} onClick={editor.resetCurrent}>
          Reset
        </button>
      </div>
      <select
        value={index}
        onChange={(event) => editor.goTo(Number(event.target.value))}
        style={{
          font: 'inherit',
          padding: 4,
          borderRadius: 6,
          background: '#1e293b',
          color: colors.textPrimary
        }}>
        {order.map((key, i) => (
          <option key={key} value={i}>
            {reviewed.has(key) ? '✓ ' : ''}
            {nameOf(key)?.name}
            {key.startsWith('lift:') ? ' (lift)' : ''}
          </option>
        ))}
      </select>
      <div
        style={{
          color:
            saveStatus === SAVE_STATUS.failed ? '#f87171' : colors.textMuted
        }}>
        {SAVE_MESSAGES[saveStatus]}
      </div>
    </div>
  )
}

/** The Trails page in run map editing mode (?edit=connections). */
const RunMapEditor = ({ terrain, editKey }) => {
  const editor = useRunMapEditor(editKey)
  if (editor.error) {
    return (
      <div style={{ padding: 24, color: colors.textSecondary }}>
        {editor.error}
      </div>
    )
  }
  if (!editor.ready) return null
  return (
    <>
      <TerrainViewer
        terrain={terrain}
        editor={{
          gameRuns: editor.gameRuns,
          currentKey: editor.currentKey,
          continuationKeys: editor.continuationKeys,
          onToggle: editor.toggle
        }}
      />
      <EditorPanel editor={editor} />
    </>
  )
}

export default RunMapEditor
