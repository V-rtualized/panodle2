import React, { useEffect, useMemo, useRef, useState } from 'react'
import { buttonStyle } from '../../components/Leaderboard/LeaderboardSignup'

const EMPTY = '.'
const lettersKey = (date) => `panodle.crossword.${date}`
const key = (x, y) => `${x},${y}`

const readLetters = (date, count) => {
  try {
    const saved = window.localStorage.getItem(lettersKey(date))
    if (saved && saved.length === count) return saved.split('')
  } catch {
    // No saved letters.
  }
  return Array(count).fill(EMPTY)
}

/** Each cell's colour and letter, by the round's state. */
const cellLook = ({ isCursor, isInWord, isOver, isRight }) => {
  if (isCursor) return { background: '#f472b6', color: '#ffffff' }
  if (isOver)
    return { background: '#e2e8f0', color: isRight ? '#0f172a' : '#dc2626' }
  return { background: isInWord ? '#bfdbfe' : '#e2e8f0', color: '#0f172a' }
}

const Cell = ({ letter, number, isStar, look, onClick }) => (
  <div
    onMouseDown={(event) => event.preventDefault()}
    onClick={onClick}
    style={{
      position: 'relative',
      aspectRatio: '1',
      borderRadius: 3,
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      fontWeight: 800,
      cursor: onClick ? 'pointer' : 'default',
      userSelect: 'none',
      ...look
    }}>
    {letter === EMPTY ? '' : letter}
    {number && (
      <span
        style={{
          position: 'absolute',
          top: 1,
          left: 2,
          fontSize: '0.4em',
          color: '#475569'
        }}>
        {number}
      </span>
    )}
    {isStar && (
      <span
        style={{
          position: 'absolute',
          top: 0,
          right: 2,
          fontSize: '0.45em',
          color: '#ffffff',
          WebkitTextStroke: '0.5px #475569'
        }}>
        ★
      </span>
    )}
  </div>
)

const ClueList = ({ words, dir, current, rightLabels, onPick }) => (
  <div style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
    <div style={{ fontWeight: 800 }}>
      {dir === 'across' ? 'Across' : 'Down'}
    </div>
    {words
      .filter((word) => word.dir === dir)
      .map((word) => {
        const isCurrent = word === current
        const isRight = rightLabels?.has(`${word.dir}:${word.label}`)
        return (
          <div
            key={word.label}
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => onPick(word)}
            style={{
              cursor: 'pointer',
              color: isCurrent ? '#f472b6' : isRight ? '#34d399' : '#cbd5e1',
              fontWeight: isCurrent ? 700 : 400
            }}>
            {word.label}. {word.clue} ({word.length})
          </div>
        )
      })}
  </div>
)

/**
 * Crossword: fill in the grid from the clues, with the device's own
 * keyboard (a hidden text box takes the letters). The letters are kept in
 * this browser. Each time every cell has a letter, the grid goes to the
 * server as a guess; a right grid wins at once, scored on time. "Give up"
 * sends the grid as it is and ends the round: the score is the words
 * right, and the grid shows the answer (wrong or empty cells in red).
 * The star word's first cell has a star in place of a number.
 */
const CrosswordRound = ({ game, round2, date }) => {
  const count = game.cells.length
  const [letters, setLetters] = useState(() => readLetters(date, count))
  const [cursor, setCursor] = useState(game.words[0].cells[0])
  const [dir, setDir] = useState(game.words[0].dir)
  const inputRef = useRef(null)
  const state = round2.state
  const isOver = round2.isOver

  useEffect(() => {
    setLetters(readLetters(date, count))
  }, [date, count])

  // With a real keyboard, typing works at once; a phone keyboard opens
  // only when the player taps the grid.
  useEffect(() => {
    if (window.matchMedia?.('(pointer: fine)').matches)
      inputRef.current?.focus()
  }, [])

  const cellAt = useMemo(
    () => new Map(game.cells.map(([x, y], index) => [key(x, y), index])),
    [game.cells]
  )
  const wordsAt = (cell) =>
    game.words.filter((word) => word.cells.includes(cell))
  const current =
    wordsAt(cursor).find((word) => word.dir === dir) ?? wordsAt(cursor)[0]
  const inWord = new Set(current.cells)
  const grid = letters.join('')

  // A full grid goes to the server; it says if the grid is right.
  const lastGuess = round2.guesses.at(-1)
  useEffect(() => {
    if (isOver || grid.includes(EMPTY) || grid === lastGuess) return
    round2.guess(grid)
  }, [grid, isOver, lastGuess, round2.guess])

  const update = (next) => {
    setLetters(next)
    window.localStorage.setItem(lettersKey(date), next.join(''))
  }

  const type = (letter) => {
    const next = [...letters]
    next[cursor] = letter
    update(next)
    const at = current.cells.indexOf(cursor)
    if (at < current.cells.length - 1) setCursor(current.cells[at + 1])
  }

  const erase = () => {
    const next = [...letters]
    const at = current.cells.indexOf(cursor)
    if (next[cursor] !== EMPTY || at === 0) {
      next[cursor] = EMPTY
    } else {
      next[current.cells[at - 1]] = EMPTY
      setCursor(current.cells[at - 1])
    }
    update(next)
  }

  const pickWord = (word) => {
    setDir(word.dir)
    setCursor(
      word.cells.find((cell) => letters[cell] === EMPTY) ?? word.cells[0]
    )
    inputRef.current?.focus()
  }

  const nextWord = (step = 1) => {
    const at = game.words.indexOf(current)
    pickWord(game.words[(at + step + game.words.length) % game.words.length])
  }

  const pickCell = (cell) => {
    const here = wordsAt(cell)
    if (cell === cursor && here.length > 1) {
      setDir(dir === 'across' ? 'down' : 'across')
    } else if (!here.some((word) => word.dir === dir)) {
      setDir(here[0].dir)
    }
    setCursor(cell)
    inputRef.current?.focus()
  }

  // The hidden box always holds one space, so a delete shows as an empty
  // box even on phone keyboards that send no key name.
  const onInput = (event) => {
    const value = event.target.value
    event.target.value = ' '
    if (value === '') {
      erase()
      return
    }
    const typed = value.replace(/[^a-z]/gi, '').toUpperCase()
    if (typed) type(typed.at(-1))
  }

  const onKeyDown = (event) => {
    if (event.key === 'Enter' || event.key === 'Tab') {
      event.preventDefault()
      nextWord(event.shiftKey ? -1 : 1)
    } else if (event.key === 'Backspace' && event.target.value === ' ') {
      // Desktop: handled here, so the box keeps its space.
      event.preventDefault()
      erase()
    }
  }

  const giveUp = () => {
    round2.guess(grid)
    round2.stop()
  }

  const shown = isOver && state?.answer ? state.answer.split('') : letters
  const numberAt = new Map(
    game.words
      .filter((word) => !word.star)
      .map((word) => [word.cells[0], word.label])
  )
  const starCell = game.words.find((word) => word.star)?.cells[0]
  const rightLabels = state?.rightLabels ? new Set(state.rightLabels) : null

  const rows = []
  for (let y = 0; y < game.height; y += 1) {
    for (let x = 0; x < game.width; x += 1) {
      const cell = cellAt.get(key(x, y))
      rows.push(
        cell === undefined ? (
          <div key={key(x, y)} />
        ) : (
          <Cell
            key={key(x, y)}
            letter={shown[cell]}
            number={numberAt.get(cell)}
            isStar={cell === starCell}
            look={cellLook({
              isCursor: !isOver && cell === cursor,
              isInWord: inWord.has(cell),
              isOver,
              isRight: letters[cell] === shown[cell]
            })}
            onClick={isOver ? undefined : () => pickCell(cell)}
          />
        )
      )
    }
  }

  return (
    <>
      <div
        style={{
          position: 'relative',
          display: 'flex',
          flexDirection: 'column',
          gap: 12
        }}>
        {!isOver && (
          <div
            style={{
              background: '#1e293b',
              borderRadius: 10,
              padding: '8px 10px',
              fontSize: 14,
              minHeight: 40
            }}>
            {current.label} {current.dir}: {current.clue} ({current.length})
          </div>
        )}
        {state?.done && (
          <div
            style={{
              fontWeight: 800,
              color: state.won ? '#34d399' : '#fca5a5'
            }}>
            {state.won
              ? 'Solved!'
              : `You gave up with ${state.wordsRight}/${state.total} words right.`}
          </div>
        )}
        <div style={{ containerType: 'inline-size' }}>
          <input
            ref={inputRef}
            defaultValue=" "
            onInput={onInput}
            onKeyDown={onKeyDown}
            disabled={isOver}
            aria-label="Crossword letter"
            autoCapitalize="characters"
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
            style={{
              position: 'absolute',
              inset: 0,
              opacity: 0,
              pointerEvents: 'none',
              // 16px stops phones from zooming in on the box.
              fontSize: 16
            }}
          />
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: `repeat(${game.width}, minmax(0, 1fr))`,
              gap: 2,
              fontSize: `calc(100cqw / ${game.width} * 0.55)`
            }}>
            {rows}
          </div>
        </div>
      </div>
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: '1fr 1fr',
          gap: 14,
          fontSize: 13
        }}>
        {['across', 'down'].map((clueDir) => (
          <ClueList
            key={clueDir}
            words={game.words}
            dir={clueDir}
            current={isOver ? null : current}
            rightLabels={rightLabels}
            onPick={isOver ? () => {} : pickWord}
          />
        ))}
      </div>
      {!isOver && (
        <div style={{ display: 'flex', justifyContent: 'center' }}>
          <button type="button" onClick={giveUp} style={buttonStyle(false)}>
            Give up
          </button>
        </div>
      )}
    </>
  )
}

export default CrosswordRound
