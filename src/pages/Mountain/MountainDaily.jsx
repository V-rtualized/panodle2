import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { ArrowRight, ChevronDown, ChevronUp } from 'lucide-react'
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
import Round2 from './Round2'
import RoundIntro from './RoundIntro'
import BabyModeButton from './BabyModeButton'
import BabyTag from '../../components/Leaderboard/BabyTag'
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
 * The part of the map the panel covers: its height on phones, else its
 * width. hasPanel tells when the panel is on the page.
 */
const usePanelInset = (panelRef, isPhone, hasPanel) => {
  const [inset, setInset] = useState(null)
  useEffect(() => {
    const panel = panelRef.current
    if (!panel) {
      setInset(null)
      return undefined
    }
    const measure = () => {
      const next = isPhone
        ? { bottom: panel.offsetHeight }
        : { left: panel.offsetLeft + panel.offsetWidth }
      setInset((previous) =>
        previous?.bottom === next.bottom && previous?.left === next.left
          ? previous
          : next
      )
    }
    const observer = new window.ResizeObserver(measure)
    observer.observe(panel)
    return () => observer.disconnect()
  }, [panelRef, isPhone, hasPanel])
  return inset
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

const panelStyle = (isPhone, isCollapsed) =>
  isPhone
    ? {
        left: 0,
        right: 0,
        bottom: 0,
        maxHeight: isCollapsed ? 'none' : '58%',
        borderRadius: '16px 16px 0 0'
      }
    : {
        top: 12,
        left: 12,
        width: 480,
        maxHeight: 'calc(100% - 24px)',
        borderRadius: 16
      }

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
 * The big "Round 2" button, in the middle of the part of the map the panel
 * does not cover. Only the button takes clicks; the map around it still
 * moves.
 */
const NextRoundButton = ({ inset, onClick }) => (
  <div
    style={{
      position: 'absolute',
      zIndex: 6,
      top: 0,
      right: 0,
      left: inset?.left ?? 0,
      bottom: inset?.bottom ?? 0,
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

/** One line about a finished round 2, for the board and the share text. */
const round2Summary = (game, state) => {
  if (!state) return ''
  if (game.type === 'trail') {
    if (!state.done) return ''
    const guesses = state.guessCount === 1 ? 'guess' : 'guesses'
    return `${state.guessCount} ${guesses} (best ${state.par})`
  }
  return `${state.found.length}/${game.total} runs`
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
  const [isCollapsed, setIsCollapsed] = useState(false)
  const [showStatsModal, setShowStatsModal] = useState(false)
  const [hoverId, setHoverId] = useState(null)
  const [focus, setFocus] = useState(null)
  const [boardVersion, setBoardVersion] = useState(0)
  const [boardRound, setBoardRound] = useState(null)
  const isToday = date === getTodayMST()
  const panelRef = useRef(null)

  const onComplete = useCallback(
    (won, guessCount) => (won ? recordWin(guessCount, date) : recordLoss(date)),
    [recordWin, recordLoss, date]
  )
  const gameState = useGameState(MAX_GUESSES, date, onComplete)
  const { guesses, won, gameOver } = gameState

  const game2 = data?.round2 ?? null
  const round2 = useRound2(date, game2, roundStartTime(date, 2))
  const isRoundOver = useCallback(
    (round) => (round === 1 ? gameOver : round2.isOver),
    [gameOver, round2.isOver]
  )
  const flow = useRoundFlow(date, isRoundOver)
  const { stage } = flow
  const round = stage.endsWith('2') ? 2 : 1
  const isIntro = stage.startsWith('intro')
  const isBoard = stage.startsWith('board')
  useStayAtBottom(
    panelScrollRef,
    panelContentRef,
    isPhone && Boolean(data) && !isIntro && !isBoard && !isCollapsed,
    stage
  )
  const needsChoice = choice === null

  useEffect(() => {
    setFocus(null)
    setBoardRound(null)
  }, [date])
  useEffect(() => setBoardRound(null), [stage])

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
  // In a "name all" game only found runs are lit, so only they move the map.
  const round2Newest =
    game2?.type === 'nameAll'
      ? round2.state?.found.at(-1)
      : round2.guesses.at(-1)
  const newestId =
    round === 1 ? (guesses[0]?.guess.id ?? null) : (round2Newest ?? null)
  useEffect(() => focusRun(newestId), [newestId, focusRun])
  useEffect(() => {
    if (stage !== 'intro2' || !game2) return
    if (game2.type === 'trail') focusOn(`run:${game2.from.id}`)
    else focusOn(game2.rule.zone ? `zone:${game2.rule.zone}` : null)
  }, [stage, game2, focusOn])

  const mapState = useMemo(() => {
    const keys = (ids) => ids.map((id) => `run:${id}`)
    if (round === 1 || !game2) {
      const answerId = won ? guesses.find((g) => g.correct)?.guess.id : null
      return {
        lit: keys(guesses.map((g) => g.guess.id)),
        marked: answerId ? keys([answerId]) : []
      }
    }
    if (game2.type === 'trail') {
      const ends = [game2.from.id, game2.to.id]
      const yourTrail = (round2.state?.trail ?? []).map((run) => run.id)
      return {
        lit: keys([...ends, ...round2.guesses]),
        marked: keys([...ends, ...yourTrail])
      }
    }
    const answers = (round2.state?.answers ?? []).map((run) => run.id)
    return {
      lit: keys([...(round2.state?.found ?? []), ...answers]),
      marked: keys(round2.state?.found ?? [])
    }
  }, [round, game2, won, guesses, round2.guesses, round2.state])

  const inset = usePanelInset(panelRef, isPhone, Boolean(data) && !isIntro)
  const isBabyRound = flow.isBaby(round)
  const game = useMemo(
    () =>
      data && {
        gameRuns: data.gameRuns,
        litKeys: mapState.lit,
        markedKeys: mapState.marked,
        focus,
        hoverKey: hoverId ? `run:${hoverId}` : null,
        babyMode: isBabyRound
      },
    [data, mapState, focus, hoverId, isBabyRound]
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
            ? round2ShareLines(game2, round2.state, round2.guesses)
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
    />
  )
  const round2Panel = game2 && (
    <Round2
      game={game2}
      round2={round2}
      runs={data?.runs ?? []}
      showSuggestions={game2.suggestions}
      inputAtBottom={isPhone}
    />
  )

  const boardShown = boardRound ?? round
  const boardBody = (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      {round === 1 ? (
        <Round1Result won={won} guessCount={guesses.length} />
      ) : (
        <div style={{ fontWeight: 800, fontSize: 17, color: '#34d399' }}>
          Round 2: {round2Summary(game2, round2.state)}
        </div>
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
      {data && (
        <TerrainViewer terrain={data.terrain} game={game} inset={inset} />
      )}
      {data && !needsChoice && isIntro && (
        <RoundIntro
          key={stage}
          title={`Round ${round}`}
          subtitle={subtitle}
          onDone={() => flow.startRound(round)}
        />
      )}
      {data && !isIntro && (
        <div
          ref={panelRef}
          style={{
            position: 'absolute',
            zIndex: 5,
            display: 'flex',
            flexDirection: 'column',
            background: 'rgba(15, 23, 42, 0.88)',
            backdropFilter: 'blur(8px)',
            boxShadow: '0 8px 30px rgba(0, 0, 0, 0.45)',
            color: '#e2e8f0',
            animation: 'mountain-panel-in 400ms ease-out',
            ...panelStyle(isPhone, isCollapsed)
          }}>
          <style>
            {
              '@keyframes mountain-panel-in { from { opacity: 0; transform: translateY(12px) } to { opacity: 1; transform: none } }'
            }
          </style>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 8,
              padding: '10px 14px 8px'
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
            {isPhone && (
              <button
                type="button"
                aria-label={isCollapsed ? 'Show the game' : 'Show the map'}
                onClick={() => setIsCollapsed((collapsed) => !collapsed)}
                style={{
                  display: 'flex',
                  padding: 6,
                  border: 'none',
                  borderRadius: 8,
                  background: 'transparent',
                  color: '#cbd5e1',
                  cursor: 'pointer'
                }}>
                {isCollapsed ? (
                  <ChevronUp size={20} />
                ) : (
                  <ChevronDown size={20} />
                )}
              </button>
            )}
          </div>
          {!isCollapsed && (
            <div
              ref={panelScrollRef}
              style={{ overflowY: 'auto', padding: '0 14px 14px' }}>
              <div ref={panelContentRef}>
                <RoundHeading
                  round={round}
                  subtitle={subtitle}
                  extra={
                    isBoard ? (
                      flow.isBaby(round) && <BabyTag />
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
          )}
        </div>
      )}
      {data && stage === 'board1' && game2 && (
        <NextRoundButton
          inset={inset}
          onClick={() => flow.setStage('intro2')}
        />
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
