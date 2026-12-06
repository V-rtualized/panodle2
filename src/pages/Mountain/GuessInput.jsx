import React, { useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { DifficultyIcon } from '../../utils/difficultyUtils'
import { matchRunName, searchRunNames } from './runNameMatch'
import { useIsPhone } from './useIsPhone'

const inputStyle = {
  width: '100%',
  padding: '12px 18px',
  borderRadius: 999,
  border: '3px solid #475569',
  background: 'rgba(30, 41, 59, 0.95)',
  color: '#e2e8f0',
  font: 'inherit',
  fontSize: 16,
  fontWeight: 700,
  outline: 'none'
}

// The list item that only repeats the typed text (see hideOtherNames).
const TYPED_TEXT_ID = 'typed-text'

const LIST_MAX_HEIGHT = 260
const LIST_GAP = 6
// Above the game area, which is above the navigation bar while the phone
// keyboard is open.
const LIST_LAYER = 2000

const listStyle = {
  padding: 4,
  borderRadius: 12,
  background: 'rgba(30, 41, 59, 0.98)',
  border: '2px solid #475569',
  boxShadow: '0 8px 20px rgba(0, 0, 0, 0.4)',
  maxHeight: LIST_MAX_HEIGHT,
  overflowY: 'auto'
}

/**
 * On a desktop the list is in the page flow below the box, so the panel's
 * scroll does not cut it off. On a phone the box is near the bottom of the
 * screen (and near the keyboard), so the list opens above it. It floats on
 * the page there, follows the box, and uses the space up to the top of the
 * visible screen.
 */
const SuggestionList = ({ anchorRef, opensUp, children }) => {
  const [place, setPlace] = useState(null)
  useEffect(() => {
    if (!opensUp) return undefined
    let frame
    const follow = () => {
      const box = anchorRef.current?.getBoundingClientRect()
      const visibleTop = window.visualViewport?.offsetTop ?? 0
      if (box) {
        const next = {
          left: box.left,
          width: box.width,
          bottom: box.top - LIST_GAP,
          maxHeight: Math.min(
            LIST_MAX_HEIGHT,
            box.top - LIST_GAP - visibleTop - 8
          )
        }
        setPlace((previous) =>
          previous &&
          previous.left === next.left &&
          previous.width === next.width &&
          previous.bottom === next.bottom &&
          previous.maxHeight === next.maxHeight
            ? previous
            : next
        )
      }
      frame = window.requestAnimationFrame(follow)
    }
    follow()
    return () => window.cancelAnimationFrame(frame)
  }, [anchorRef, opensUp])

  if (!opensUp)
    return <div style={{ ...listStyle, marginTop: LIST_GAP }}>{children}</div>
  if (!place) return null
  return createPortal(
    <div
      style={{
        ...listStyle,
        position: 'fixed',
        left: place.left,
        width: place.width,
        top: place.bottom,
        transform: 'translateY(-100%)',
        maxHeight: Math.max(80, place.maxHeight),
        zIndex: LIST_LAYER,
        fontFamily: '"Inter", sans-serif'
      }}>
      {children}
    </div>,
    document.body
  )
}

const RunChoice = ({ run, isSelected, showDifficulty, onPick, onHover }) => (
  <button
    type="button"
    onMouseDown={(event) => event.preventDefault()}
    onClick={() => onPick(run)}
    onMouseEnter={onHover}
    style={{
      display: 'flex',
      width: '100%',
      alignItems: 'center',
      gap: 8,
      padding: '8px 12px',
      border: 'none',
      borderRadius: 8,
      cursor: 'pointer',
      font: 'inherit',
      textAlign: 'left',
      background: isSelected ? '#2563eb' : 'transparent',
      color: '#e2e8f0'
    }}>
    {run.difficulty ? (
      <DifficultyIcon difficulty={run.difficulty} size={13} />
    ) : (
      <span style={{ width: 13, textAlign: 'center', fontWeight: 800 }}>?</span>
    )}
    <span style={{ fontWeight: 700 }}>{run.name}</span>
    {showDifficulty && <span style={{ opacity: 0.7 }}>({run.difficulty})</span>}
  </button>
)

/**
 * The guess box. With suggestions on, a list of matching names shows while
 * typing. With hideOtherNames the list has one item only, so it cannot show
 * names the player has not thought of: the typed text with a "?", or the
 * run that the text is close enough to (runNameMatch). Enter picks the marked name, or else the name runNameMatch finds.
 * When several runs share that name, the player picks the difficulty.
 * excludedIds are runs that cannot be guessed again.
 */
const GuessInput = ({
  runs,
  excludedIds,
  onGuess,
  showSuggestions,
  hideOtherNames = false,
  disabled = false,
  placeholder = 'Type a run name...'
}) => {
  const [text, setText] = useState('')
  const [selected, setSelected] = useState(-1)
  const [message, setMessage] = useState(null)
  const [choices, setChoices] = useState([])
  const [isFocused, setIsFocused] = useState(false)
  const inputRef = useRef(null)
  const isPhone = useIsPhone()

  const suggestions = useMemo(() => {
    if (!showSuggestions) return []
    if (hideOtherNames) {
      if (!text.trim()) return []
      const found = matchRunName(runs, text)
      return found.length > 0
        ? found
        : [{ id: TYPED_TEXT_ID, name: text.trim(), difficulty: null }]
    }
    return searchRunNames(
      runs.filter((run) => !excludedIds.has(run.id)),
      text
    )
  }, [runs, excludedIds, text, showSuggestions, hideOtherNames])
  const sharedNames = useMemo(() => {
    const counts = new Map()
    runs.forEach((run) => counts.set(run.name, (counts.get(run.name) ?? 0) + 1))
    return counts
  }, [runs])

  const reset = () => {
    setText('')
    setSelected(-1)
    setMessage(null)
    setChoices([])
  }

  const submit = (run) => {
    if (run.id === TYPED_TEXT_ID) {
      submitText()
      return
    }
    if (excludedIds.has(run.id)) {
      setMessage(`You already guessed ${run.name}.`)
      return
    }
    reset()
    onGuess(run.id)
  }

  const submitText = () => {
    const found = matchRunName(runs, text)
    if (found.length === 0) {
      setMessage('No run has that name.')
      return
    }
    if (found.length === 1) {
      submit(found[0])
      return
    }
    setMessage(null)
    setChoices(found)
  }

  const onKeyDown = (event) => {
    if (event.key === 'ArrowDown' && suggestions.length > 0) {
      event.preventDefault()
      setSelected((index) => Math.min(suggestions.length - 1, index + 1))
    } else if (event.key === 'ArrowUp' && suggestions.length > 0) {
      event.preventDefault()
      setSelected((index) => Math.max(-1, index - 1))
    } else if (event.key === 'Enter') {
      event.preventDefault()
      if (suggestions[selected]) submit(suggestions[selected])
      else if (text.trim()) submitText()
    } else if (event.key === 'Escape') {
      setSelected(-1)
      setIsFocused(false)
    }
  }

  const isListOpen = isFocused && suggestions.length > 0 && choices.length === 0

  return (
    <div style={{ position: 'relative' }}>
      <input
        ref={inputRef}
        type="text"
        value={text}
        disabled={disabled}
        placeholder={placeholder}
        autoComplete="off"
        autoCorrect="off"
        spellCheck={false}
        onChange={(event) => {
          setText(event.target.value)
          setSelected(-1)
          setMessage(null)
          setChoices([])
          setIsFocused(true)
        }}
        onFocus={() => setIsFocused(true)}
        onBlur={() => setIsFocused(false)}
        onKeyDown={onKeyDown}
        style={{ ...inputStyle, opacity: disabled ? 0.5 : 1 }}
      />
      {isListOpen && (
        <SuggestionList anchorRef={inputRef} opensUp={isPhone}>
          {suggestions.map((run, index) => (
            <RunChoice
              key={run.id}
              run={run}
              isSelected={index === selected}
              showDifficulty={sharedNames.get(run.name) > 1}
              onPick={submit}
              onHover={() => setSelected(index)}
            />
          ))}
        </SuggestionList>
      )}
      {choices.length > 0 && (
        <div
          style={{ marginTop: 8, display: 'flex', flexWrap: 'wrap', gap: 6 }}>
          <span style={{ width: '100%', fontSize: 13, color: '#cbd5e1' }}>
            Two or more runs have this name. Which one?
          </span>
          {choices.map((run) => (
            <div key={run.id} style={{ flex: '1 1 140px' }}>
              <RunChoice
                run={run}
                isSelected={false}
                showDifficulty
                onPick={submit}
                onHover={() => {}}
              />
            </div>
          ))}
        </div>
      )}
      {message && (
        <div style={{ marginTop: 6, fontSize: 13, color: '#fca5a5' }}>
          {message}
        </div>
      )}
    </div>
  )
}

export default GuessInput
