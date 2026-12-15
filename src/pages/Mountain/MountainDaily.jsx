import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { ArrowRight } from 'lucide-react'
import { useSearchParams } from 'react-router-dom'
import TerrainViewer from '../Trails/TerrainViewer'
import GameCompleteModal from '../../components/GameCompleteModal'
import ModalWrapper from '../../components/ModalWrapper'
import Leaderboard from '../../components/Leaderboard/Leaderboard'
import LeaderboardSignup, {
  buttonStyle
} from '../../components/Leaderboard/LeaderboardSignup'
import { useGameState } from '../../hooks/useGameState'
import { useStats } from '../../hooks/useStats'
import { api } from '../../services/api'
import { useLeaderboardChoice } from '../../services/leaderboardChoice'
import { MAX_GUESSES } from '../../constants/gameConfig'
import { formatDate, getTodayMST } from '../../utils/dateUtils'
import {
  generateMountainShareText,
  round2ShareLines
} from '../../utils/shareUtils'
import { useMountainData } from './useMountainData'
import { roundStartTime, useRoundFlow } from './useRoundFlow'
import { useRound2 } from './useRound2'
import GuessGrid, { HINT_COLUMNS } from './GuessGrid'
import Round1, { Round1Result } from './Round1'
import { useRound1Answer } from './useRound1Answer'
import Round2 from './Round2'
import { HigherLowerSummary } from './HigherLowerRound'
import RoundIntro from './RoundIntro'
import BabyModeButton, { BabyOn } from './BabyModeButton'
import { useIsPhone } from './useIsPhone'

const ROUND1_SUBTITLE = 'Guess the run from the clues'

// The visible screen shrinks by more than this when a phone keyboard opens.
const KEYBOARD_PIXELS = 120
// Above the navigation bar (theme zIndex.navigation).
const ABOVE_NAVIGATION = 1001

/**
 * The screen area for the game: below the navigation bar at the top, and
 * above the phone keyboard. While the keyboard is open the game takes the
 * whole visible screen, so the tabs do not take space from it.
 */
const useGameArea = () => {
  const [area, setArea] = useState({ top: 0, height: window.innerHeight })
  useEffect(() => {
    const viewport = window.visualViewport
    const nav = document.querySelector('nav[role="navigation"]')
    let fullHeight = 0
    let width = window.innerWidth
    const measure = () => {
      const height = viewport ? viewport.height : window.innerHeight
      const offsetTop = viewport ? viewport.offsetTop : 0
      if (window.innerWidth !== width) {
        width = window.innerWidth
        fullHeight = 0
      }
      fullHeight = Math.max(fullHeight, height)
      const keyboardOpen = fullHeight - height > KEYBOARD_PIXELS
      const navBottom = nav
        ? Math.max(0, nav.getBoundingClientRect().bottom)
        : 0
      const next = keyboardOpen
        ? { top: offsetTop, height, keyboardOpen }
        : { top: navBottom, height: height - navBottom, keyboardOpen }
      setArea((previous) =>
        previous.top === next.top &&
        previous.height === next.height &&
        previous.keyboardOpen === next.keyboardOpen
          ? previous
          : next
      )
    }
    measure()
    viewport?.addEventListener('resize', measure)
    viewport?.addEventListener('scroll', measure)
    window.addEventListener('resize', measure)
    const observer = nav ? new window.ResizeObserver(measure) : null
    observer?.observe(nav)
    return () => {
      viewport?.removeEventListener('resize', measure)
      viewport?.removeEventListener('scroll', measure)
      window.removeEventListener('resize', measure)
      observer?.disconnect()
    }
  }, [])
  return area
}

/**
 * Keeps a scroll box at its bottom when it or its content changes size, so
 * the guess box at the bottom of the phone panel stays in view after a
 * guess and when the keyboard opens.
 */
const useStayAtBottom = (scrollRef, contentRef, enabled, stage) => {
  useEffect(() => {
    const box = scrollRef.current
    const content = contentRef.current
    if (!enabled || !box || !content) return undefined
    const toBottom = () => {
      box.scrollTop = box.scrollHeight
    }
    toBottom()
    const observer = new window.ResizeObserver(toBottom)
    observer.observe(box)
    observer.observe(content)
    return () => observer.disconnect()
  }, [scrollRef, contentRef, enabled, stage])
}

// Game types with no map: the game fills the page (no map half, and the
// phone's Map tab is off); the content keeps a readable width.
const FULL_PAGE_TYPES = new Set(['order', 'groups', 'crossword', 'higherLower'])
const FULL_PAGE_CONTENT_WIDTH = 640
// Side padding of the panel's heading and content.
const PANEL_SIDE_PADDING = 14
// Wide screens: the game on the left, the map on the right.
const GAME_COLUMN_WIDTH = 'clamp(420px, 40%, 600px)'
// Phones: the Game and Map tabs above the game area.
const PHONE_TABS_HEIGHT = 40

/** Where the game panel sits: the page, the phone area or the left column. */
const panelStyle = (isPhone, isFullPage) =>
  isPhone
    ? { top: PHONE_TABS_HEIGHT, left: 0, right: 0, bottom: 0 }
    : isFullPage
      ? { top: 0, left: 0, right: 0, bottom: 0 }
      : {
          top: 0,
          left: 0,
          bottom: 0,
          width: GAME_COLUMN_WIDTH,
          borderRight: '1px solid rgba(148, 163, 184, 0.2)'
        }

/** The map's part of the game area: right of the game, or (phone) all of it. */
const mapAreaStyle = (isPhone) =>
  isPhone
    ? { top: PHONE_TABS_HEIGHT, left: 0, right: 0, bottom: 0 }
    : { top: 0, left: GAME_COLUMN_WIDTH, right: 0, bottom: 0 }

/**
 * Phones: one of the game and the map fills the screen. Map is off for
 * games with no map.
 */
const PhoneTabs = ({ view, onChange, hasMap }) => (
  <div
    role="tablist"
    style={{
      position: 'absolute',
      top: 0,
      left: 0,
      right: 0,
      height: PHONE_TABS_HEIGHT,
      zIndex: 7,
      display: 'flex',
      gap: 6,
      padding: '5px 10px',
      boxSizing: 'border-box',
      background: 'rgba(30, 41, 59, 0.95)',
      borderBottom: '1px solid rgba(148, 163, 184, 0.2)'
    }}>
    {[
      { id: 'game', label: 'Game', enabled: true },
      { id: 'map', label: 'Map', enabled: hasMap }
    ].map((tab) => {
      const isActive = tab.enabled && (view === tab.id || !hasMap)
      return (
        <button
          key={tab.id}
          type="button"
          role="tab"
          aria-selected={isActive}
          disabled={!tab.enabled}
          title={tab.enabled ? undefined : 'This game has no map'}
          onClick={() => onChange(tab.id)}
          style={{
            flex: 1,
            border: 'none',
            borderRadius: 8,
            font: 'inherit',
            fontSize: 14,
            fontWeight: 700,
            cursor: tab.enabled ? 'pointer' : 'default',
            background: isActive ? '#2563eb' : 'transparent',
            color: isActive ? '#ffffff' : '#94a3b8',
            opacity: tab.enabled ? 1 : 0.4
          }}>
          {tab.label}
        </button>
      )
    })}
  </div>
)

/** Phones, Map tab, "Find it": the run to find and the Confirm button. */
const FindItBar = ({ run, canConfirm, onConfirm }) => (
  <div
    style={{
      position: 'absolute',
      left: 10,
      right: 10,
      bottom: 12,
      zIndex: 6,
      display: 'flex',
      alignItems: 'center',
      gap: 10,
      padding: '10px 12px',
      borderRadius: 14,
      background: 'rgba(15, 23, 42, 0.92)',
      border: '1px solid rgba(148, 163, 184, 0.25)',
      color: '#e2e8f0'
    }}>
    <div style={{ flex: 1, fontSize: 14 }}>
      Find <b>{run.name}</b>
      <div style={{ fontSize: 12, color: '#94a3b8' }}>
        {canConfirm ? 'Run selected.' : 'Select the run on the map.'}
      </div>
    </div>
    <button
      type="button"
      disabled={!canConfirm}
      onClick={onConfirm}
      style={{
        ...buttonStyle(true),
        opacity: canConfirm ? 1 : 0.45,
        cursor: canConfirm ? 'pointer' : 'default'
      }}>
      Confirm
    </button>
  </div>
)

const Message = ({ children }) => (
  <div
    style={{
      position: 'absolute',
      inset: 0,
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      color: '#cbd5e1',
      fontSize: 18
    }}>
    {children}
  </div>
)

/**
 * The round's name and what to do; it stays while the round lasts.
 * `extra` sits at the right of the round's name (the baby mode control).
 */
const RoundHeading = ({ round, subtitle, extra }) => (
  <div style={{ marginBottom: 10 }}>
    <div
      style={{
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        gap: 8,
        flexWrap: 'wrap',
        fontSize: 12,
        fontWeight: 800,
        letterSpacing: 1,
        textTransform: 'uppercase',
        color: '#60a5fa'
      }}>
      Round {round}
      <span style={{ textTransform: 'none', letterSpacing: 0 }}>{extra}</span>
    </div>
    <div style={{ fontSize: 15, fontWeight: 700, color: '#e2e8f0' }}>
      {subtitle}
    </div>
  </div>
)

/**
 * The big "Round 2" button, in the middle of the map. Only the button takes clicks; the map around it still
 * moves.
 */
const NextRoundButton = ({ onClick }) => (
  <div
    style={{
      position: 'absolute',
      zIndex: 6,
      inset: 0,
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      pointerEvents: 'none'
    }}>
    <style>
      {
        '@keyframes next-round-pulse { 0%, 100% { box-shadow: 0 0 0 0 rgba(59, 130, 246, 0.7), 0 10px 30px rgba(0, 0, 0, 0.5) } 50% { box-shadow: 0 0 0 14px rgba(59, 130, 246, 0), 0 10px 30px rgba(0, 0, 0, 0.5) } }'
      }
    </style>
    <button
      type="button"
      onClick={onClick}
      style={{
        pointerEvents: 'auto',
        display: 'flex',
        alignItems: 'center',
        gap: 10,
        padding: '16px 30px',
        border: '2px solid rgba(255, 255, 255, 0.85)',
        borderRadius: 999,
        background: 'linear-gradient(135deg, #2563eb, #7c3aed)',
        color: '#ffffff',
        fontFamily: '"Outfit", sans-serif',
        fontSize: 22,
        fontWeight: 800,
        cursor: 'pointer',
        animation: 'next-round-pulse 1.8s ease-in-out infinite'
      }}>
      Continue to Round 2
      <ArrowRight size={24} strokeWidth={3} />
    </button>
  </div>
)

const plural = (count, one, many) => `${count} ${count === 1 ? one : many}`
const metresText = (metres) => `${metres.toLocaleString('en-US')} m`

/** One line about a finished round 2, for the board. */
const round2Summary = (game, state) => {
  if (!state) return ''
  switch (game.type) {
    case 'trail':
      return state.done
        ? `${plural(state.guessCount, 'guess', 'guesses')} (best ${state.par})`
        : ''
    case 'nameAll':
      return `${state.found.length}/${game.total} runs`
    case 'findIt':
      return `${metresText(state.metres)} off`
    case 'mysteryTrail':
      return state.done
        ? plural(state.guessCount, 'guess', 'guesses')
        : `${state.found.length}/${game.count} runs, ${plural(state.guessCount, 'guess', 'guesses')}`
    case 'buildTrail':
      if (state.gaveUp) return 'gave up'
      return state.complete
        ? `${metresText(state.metres)} (best ${metresText(state.best.metres)})`
        : ''
    case 'order':
      return state.done ? `${state.score}/${state.total} in order` : ''
    case 'groups':
      if (!state.done) return ''
      return state.won
        ? `all groups, ${plural(state.mistakes, 'mistake', 'mistakes')}`
        : `${state.scoredFound}/${game.groupCount} groups`
    case 'higherLower':
      return state.done ? `${state.right}/${state.total} right` : ''
    case 'crossword':
      if (!state.done) return ''
      return state.won
        ? 'crossword solved'
        : `gave up, ${state.wordsRight}/${state.total} words`
    default:
      return ''
  }
}

/**
 * What the map shows in round 2, by game type: lit runs (colour and
 * name), marked runs (green), runs lit without a name, and whether no run
 * shows a name at all.
 */
const round2MapState = (game, guesses, state) => {
  const keys = (ids) => ids.map((id) => `run:${id}`)
  switch (game.type) {
    case 'trail': {
      const ends = [game.from.id, game.to.id]
      const yourTrail = (state?.trail ?? []).map((run) => run.id)
      return {
        lit: keys([...ends, ...guesses]),
        marked: keys([...ends, ...yourTrail])
      }
    }
    case 'nameAll': {
      const answers = (state?.answers ?? []).map((run) => run.id)
      return {
        lit: keys([...(state?.found ?? []), ...answers]),
        marked: keys(state?.found ?? [])
      }
    }
    case 'findIt': {
      const results = state?.results ?? []
      const answers = results.map((result) => result.run.id)
      const picks = results.map((result) => result.picked.id)
      return {
        lit: keys([...answers, ...picks]),
        marked: keys(answers),
        hideRunNames: !state?.done
      }
    }
    case 'mysteryTrail': {
      const found = new Set(state?.found ?? [])
      // The names show once the trail is done or the time is up.
      const hidden = state?.trail ? [] : game.lit.filter((id) => !found.has(id))
      return {
        lit: keys(game.lit),
        marked: keys([...found]),
        nameless: keys(hidden)
      }
    }
    case 'buildTrail': {
      const trail = (state?.trail ?? []).map((run) => run.id)
      const best = (state?.best?.trail ?? []).map((run) => run.id)
      return { lit: keys([...trail, ...best]), marked: keys(trail) }
    }
    case 'order':
    case 'higherLower':
      // Shown on the whole page, with no map.
      return { lit: [], marked: [] }
    default:
      return { lit: [], marked: [] }
  }
}

/** The run the map moves to after a round 2 guess, by game type. */
const round2NewestRun = (game, guesses, state) => {
  switch (game?.type) {
    case 'nameAll':
    case 'mysteryTrail':
      // Only found runs are lit, so only they move the map.
      return state?.found.at(-1) ?? null
    case 'findIt':
    case 'order':
    case 'groups':
    case 'crossword':
    case 'higherLower':
      // The player keeps their own view while looking around the map.
      return null
    default:
      return guesses.at(-1) ?? null
  }
}

/** Where the map starts in round 2, by game type. */
const round2StartFocus = (game) => {
  switch (game.type) {
    case 'trail':
      return `run:${game.from.id}`
    case 'nameAll':
      // A list of zones has no one place to start.
      return typeof game.rule.zone === 'string'
        ? `zone:${game.rule.zone}`
        : null
    case 'mysteryTrail':
      return `run:${game.lit[0]}`
    default:
      return null
  }
}

/**
 * Sends a finished round's result once, when the player has joined the
 * leaderboard and the board is still open (today). refresh() runs after.
 */
const useSubmitResult = ({
  date,
  round,
  isReady,
  guesses,
  seconds,
  baby,
  refresh
}) => {
  const [choice] = useLeaderboardChoice()
  const isToday = date === getTodayMST()
  useEffect(() => {
    if (!isReady || !isToday || !choice?.joined) return
    const key = `panodle.flow.${date}.submitted${round}`
    if (window.localStorage.getItem(key)) return
    window.localStorage.setItem(key, 'sending')
    api
      .submitResult({ date, round, guesses, seconds, baby }, choice.token)
      .then((response) => {
        if (response.success) window.localStorage.setItem(key, 'sent')
        else {
          console.error('Result not saved:', response.error)
          window.localStorage.removeItem(key)
        }
        refresh()
      })
      .catch(() => window.localStorage.removeItem(key))
  }, [isReady, isToday, choice, date, round, guesses, seconds, baby, refresh])
}

/**
 * The mountain game: the 3D map fills the screen and the rounds sit on top
 * of it (a side panel on wide screens, a bottom sheet on phones).
 * Each round starts with an intro card and ends on its leaderboard.
 */
const MountainDaily = ({ date, puzzle }) => {
  const { data, error } = useMountainData(date)
  const [choice] = useLeaderboardChoice()
  const { recordWin, recordLoss } = useStats()
  const isPhone = useIsPhone()
  const panelScrollRef = useRef(null)
  const panelContentRef = useRef(null)
  const gameArea = useGameArea()
  // Phones show one of 'game' and 'map'.
  const [phoneView, setPhoneView] = useState('game')
  const [showStatsModal, setShowStatsModal] = useState(false)
  const [hoverId, setHoverId] = useState(null)
  const [focus, setFocus] = useState(null)
  const [boardVersion, setBoardVersion] = useState(0)
  const [boardRound, setBoardRound] = useState(null)
  const isToday = date === getTodayMST()

  const onComplete = useCallback(
    (won, guessCount) => (won ? recordWin(guessCount, date) : recordLoss(date)),
    [recordWin, recordLoss, date]
  )
  const gameState = useGameState(MAX_GUESSES, date, onComplete)
  const { guesses, won, gameOver } = gameState
  const round1Answer = useRound1Answer(date, gameState)

  const game2 = data?.round2 ?? null
  const round2 = useRound2(date, game2, roundStartTime(date, 2))
  // Higher or lower shows its last answer and the score before the board.
  const [round2EndShownOn, setRound2EndShownOn] = useState(null)
  const onRound2Finished = useCallback(() => setRound2EndShownOn(date), [date])
  const canLeaveRound = useCallback(
    (n) =>
      n !== 2 || game2?.type !== 'higherLower' || round2EndShownOn === date,
    [game2?.type, round2EndShownOn, date]
  )
  const isRoundOver = useCallback(
    (round) => (round === 1 ? gameOver : round2.isOver),
    [gameOver, round2.isOver]
  )
  // An archive round 2 card opens the game at round 2 (?round=2).
  const [params] = useSearchParams()
  const startAtRound2 =
    !isToday && params.get('round') === '2' && Boolean(game2)
  const flow = useRoundFlow(date, isRoundOver, startAtRound2, canLeaveRound)
  const { stage } = flow
  const round = stage.endsWith('2') ? 2 : 1
  const isIntro = stage.startsWith('intro')
  const isBoard = stage.startsWith('board')
  // A crossword has no guess box at the bottom; its grid is at the top.
  const isCrossword = round === 2 && game2?.type === 'crossword'
  useStayAtBottom(
    panelScrollRef,
    panelContentRef,
    isPhone &&
      Boolean(data) &&
      !isIntro &&
      !isBoard &&
      !isCrossword &&
      phoneView === 'game',
    stage
  )
  const needsChoice = choice === null

  useEffect(() => {
    setFocus(null)
    setBoardRound(null)
  }, [date])
  useEffect(() => setBoardRound(null), [stage])
  // A new round starts on the phone's Game tab, where its clues are.
  useEffect(() => {
    if (isIntro) setPhoneView('game')
  }, [isIntro])

  const refreshBoards = useCallback(() => setBoardVersion((n) => n + 1), [])
  const round1Ids = useMemo(
    () => guesses.map((guess) => guess.guess.id).reverse(),
    [guesses]
  )
  useSubmitResult({
    date,
    round: 1,
    isReady: stage !== 'intro1' && stage !== 'round1' && gameOver,
    guesses: round1Ids,
    seconds: flow.secondsOf(1),
    baby: flow.isBaby(1),
    refresh: refreshBoards
  })
  // In groups, the score is fixed when the mistakes run out; the time
  // stops there too, even if the player keeps going.
  const isScoreFixed =
    game2?.type === 'groups' && Boolean(round2.state?.outOfMistakes)
  const { markEnd } = flow
  useEffect(() => {
    if (isScoreFixed) markEnd(2)
  }, [isScoreFixed, markEnd])

  useSubmitResult({
    date,
    round: 2,
    isReady: stage === 'board2' && Boolean(game2?.leaderboard),
    guesses: round2.guesses,
    seconds: flow.secondsOf(2),
    baby: flow.isBaby(2),
    refresh: refreshBoards
  })

  // Map focus: a round's start point, then each new guess.
  const focusOn = useCallback((key) => setFocus(key ? { key } : null), [])
  const focusRun = useCallback((id) => focusOn(id && `run:${id}`), [focusOn])
  const newestId =
    round === 1
      ? (guesses[0]?.guess.id ?? null)
      : round2NewestRun(game2, round2.guesses, round2.state)
  useEffect(() => focusRun(newestId), [newestId, focusRun])
  useEffect(() => {
    if (stage !== 'intro2' || !game2) return
    focusOn(round2StartFocus(game2))
  }, [stage, game2, focusOn])

  // "Find it": the run the player selected but has not sent yet.
  const [pendingRun, setPendingRun] = useState(null)
  useEffect(() => setPendingRun(null), [date, stage])
  const isFindingIt =
    stage === 'round2' && game2?.type === 'findIt' && !round2.isOver
  const selectRun = useCallback(
    (key) => setPendingRun(key.startsWith('run:') ? key.slice(4) : null),
    []
  )
  const confirmRun = useCallback(() => {
    if (!pendingRun) return
    round2.guess(pendingRun)
    setPendingRun(null)
  }, [pendingRun, round2])
  const findIt = useMemo(
    () => ({ pending: pendingRun, confirm: confirmRun }),
    [pendingRun, confirmRun]
  )

  const mapState = useMemo(() => {
    const keys = (ids) => ids.map((id) => `run:${id}`)
    if (round === 1 || !game2) {
      const answerId = won ? guesses.find((g) => g.correct)?.guess.id : null
      return {
        lit: keys(guesses.map((g) => g.guess.id)),
        marked: answerId ? keys([answerId]) : []
      }
    }
    return round2MapState(game2, round2.guesses, round2.state)
  }, [round, game2, won, guesses, round2.guesses, round2.state])

  // Round 2 games that need no map show on the whole page.
  const isFullPage = round === 2 && FULL_PAGE_TYPES.has(game2?.type)
  const hasMap = !isFullPage
  const isMapShown = hasMap && (!isPhone || phoneView === 'map')
  const isPanelShown = !isPhone || !isMapShown
  const findTarget = isFindingIt
    ? game2.runs[round2.state?.results?.length ?? 0]
    : null
  const fullPageColumn = isFullPage
    ? {
        width: '100%',
        maxWidth: FULL_PAGE_CONTENT_WIDTH,
        margin: '0 auto',
        boxSizing: 'border-box'
      }
    : undefined
  const isBabyRound = flow.isBaby(round)
  const game = useMemo(
    () =>
      data && {
        gameRuns: data.gameRuns,
        litKeys: mapState.lit,
        markedKeys: mapState.marked,
        focus,
        hoverKey: hoverId ? `run:${hoverId}` : null,
        selectedKey: pendingRun ? `run:${pendingRun}` : null,
        babyMode: isBabyRound,
        hideRunNames: Boolean(mapState.hideRunNames),
        namelessKeys: mapState.nameless ?? [],
        onSelectRun: isFindingIt ? selectRun : null
      },
    [
      data,
      mapState,
      focus,
      hoverId,
      pendingRun,
      isBabyRound,
      isFindingIt,
      selectRun
    ]
  )

  // Sharing waits for the end of the day's last round.
  const canShare = stage === 'board2' || (stage === 'board1' && !game2)
  const shareText = canShare
    ? generateMountainShareText({
        won,
        guesses,
        maxGuesses: MAX_GUESSES,
        date,
        hintKeys: HINT_COLUMNS.map((column) => column.key),
        round2:
          game2 && round2.isOver
            ? round2ShareLines(
                game2,
                round2.state,
                round2.guesses,
                flow.secondsOf(2)
              )
            : ''
      })
    : null
  const [copied, setCopied] = useState(false)
  const share = () =>
    shareText &&
    navigator.clipboard?.writeText(shareText).then(() => {
      setCopied(true)
      setTimeout(() => setCopied(false), 1500)
    })

  const subtitle = round === 1 ? ROUND1_SUBTITLE : game2?.subtitle

  const round1Panel = (
    <Round1
      date={date}
      runs={data?.runs ?? []}
      gameState={gameState}
      notice={puzzle.notice}
      onHoverRun={setHoverId}
      onFocusRun={focusRun}
      inputAtBottom={isPhone}
      answer={round1Answer}
    />
  )
  const round2Panel = game2 && (
    <Round2
      date={date}
      game={game2}
      round2={round2}
      runs={data?.runs ?? []}
      showSuggestions={game2.suggestions}
      inputAtBottom={isPhone}
      findIt={findIt}
      onFinished={onRound2Finished}
    />
  )

  const boardShown = boardRound ?? round
  const boardBody = (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      {round === 1 ? (
        <Round1Result
          won={won}
          guessCount={guesses.length}
          answer={round1Answer}
        />
      ) : (
        <div
          style={{
            fontWeight: 800,
            fontSize: 17,
            color:
              round2.state?.gaveUp ||
              (game2?.type === 'groups' && round2.state?.won === false)
                ? '#fca5a5'
                : '#34d399'
          }}>
          Round 2: {round2Summary(game2, round2.state)}
        </div>
      )}
      {round === 2 && game2?.type === 'higherLower' && (
        <HigherLowerSummary state={round2.state} />
      )}
      {stage === 'board2' && (
        <div style={{ display: 'flex', gap: 6 }}>
          {[1, 2].map((n) => (
            <button
              key={n}
              type="button"
              onClick={() => setBoardRound(n)}
              style={{
                ...buttonStyle(boardShown === n),
                padding: '5px 12px',
                fontSize: 12
              }}>
              Round {n} board
            </button>
          ))}
        </div>
      )}
      <Leaderboard date={date} round={boardShown} refreshKey={boardVersion} />
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        {canShare && (
          <button type="button" style={buttonStyle(true)} onClick={share}>
            {copied ? 'Copied!' : 'Share'}
          </button>
        )}
        {isToday && (
          <button
            type="button"
            style={buttonStyle(false)}
            onClick={() => setShowStatsModal(true)}>
            Stats
          </button>
        )}
      </div>
      {stage === 'board1' && game2 && isPhone && (
        <button
          type="button"
          style={{ ...buttonStyle(true), alignSelf: 'flex-start' }}
          onClick={() => flow.setStage('intro2')}>
          Continue to Round 2
        </button>
      )}
      {stage === 'board1' && !game2 && (
        <div style={{ fontSize: 13, color: '#94a3b8' }}>
          There is no round 2 today. Come back tomorrow!
        </div>
      )}
      {stage === 'board2' && (
        <div style={{ fontSize: 13, color: '#94a3b8' }}>
          That is all for today. Come back tomorrow!
        </div>
      )}
      <details>
        <summary style={{ cursor: 'pointer', fontSize: 13, color: '#cbd5e1' }}>
          Your round {round} guesses
        </summary>
        <div style={{ marginTop: 10 }}>
          {round === 1 ? (
            <GuessGrid
              guesses={guesses}
              onHover={setHoverId}
              onFocus={focusRun}
            />
          ) : (
            round2Panel
          )}
        </div>
      </details>
    </div>
  )

  return (
    <div
      style={{
        position: 'fixed',
        top: gameArea.top,
        left: 0,
        right: 0,
        height: gameArea.height,
        zIndex: gameArea.keyboardOpen ? ABOVE_NAVIGATION : undefined,
        background: '#0f172a',
        fontFamily: '"Inter", sans-serif'
      }}>
      {error && <Message>{error}</Message>}
      {!error && !data && <Message>Loading mountain...</Message>}
      {data && isPhone && !isIntro && (
        <PhoneTabs view={phoneView} onChange={setPhoneView} hasMap={hasMap} />
      )}
      {data && hasMap && (
        <div
          style={{
            position: 'absolute',
            ...mapAreaStyle(isPhone),
            // Hidden, not removed, so the map keeps its view.
            visibility: isMapShown ? 'visible' : 'hidden'
          }}>
          <TerrainViewer terrain={data.terrain} game={game} />
          {stage === 'board1' && game2 && (
            <NextRoundButton onClick={() => flow.setStage('intro2')} />
          )}
          {isPhone && findTarget && (
            <FindItBar
              run={findTarget}
              canConfirm={Boolean(pendingRun)}
              onConfirm={confirmRun}
            />
          )}
        </div>
      )}
      {data && !needsChoice && isIntro && (
        <RoundIntro
          key={stage}
          title={`Round ${round}`}
          subtitle={subtitle}
          onDone={() => flow.startRound(round)}
        />
      )}
      {data && !isIntro && isPanelShown && (
        <div
          style={{
            position: 'absolute',
            zIndex: 5,
            display: 'flex',
            flexDirection: 'column',
            background: '#0f172a',
            color: '#e2e8f0',
            ...panelStyle(isPhone, isFullPage)
          }}>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 8,
              padding: '10px 14px 8px',
              // The heading has its own side padding, so its column is that
              // much wider to line its text up with the content below.
              ...(fullPageColumn && {
                ...fullPageColumn,
                maxWidth: FULL_PAGE_CONTENT_WIDTH + 2 * PANEL_SIDE_PADDING
              })
            }}>
            <div style={{ flex: 1 }}>
              <div
                style={{
                  fontFamily: '"Outfit", sans-serif',
                  fontSize: 20,
                  fontWeight: 800
                }}>
                Panodle
              </div>
              <div style={{ fontSize: 12, color: '#94a3b8' }}>
                {formatDate(date)}
                {isToday ? '' : ' (archive)'}
              </div>
            </div>
          </div>
          <div
            ref={panelScrollRef}
            style={{ flex: 1, overflowY: 'auto', padding: '0 14px 14px' }}>
            <div ref={panelContentRef} style={fullPageColumn}>
              <RoundHeading
                round={round}
                subtitle={subtitle}
                extra={
                  // No map, so no baby mode.
                  isFullPage ? null : isBoard ? (
                    flow.isBaby(round) && <BabyOn />
                  ) : (
                    <BabyModeButton
                      isOn={flow.isBaby(round)}
                      onTurnOn={() => flow.turnOnBaby(round)}
                    />
                  )
                }
              />
              {isBoard ? boardBody : round === 1 ? round1Panel : round2Panel}
            </div>
          </div>
        </div>
      )}
      {data && needsChoice && (
        <ModalWrapper
          isOpen
          onClose={() => {}}
          maxWidth="440px"
          showCloseButton={false}>
          <LeaderboardSignup />
        </ModalWrapper>
      )}
      <GameCompleteModal
        isOpen={showStatsModal && gameOver}
        won={won}
        guessCount={guesses.length}
        shareText={shareText}
        onClose={() => setShowStatsModal(false)}
      />
    </div>
  )
}

export default MountainDaily
