import React, { useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Calendar } from 'lucide-react'
import PageHeader from '../../../components/PageHeader'
import InfoBox from '../../../components/InfoBox'
import ArchiveDateGrid from './ArchiveDateGrid'
import ArchiveDateCard from './ArchiveDateCard'
import Round2Card from './Round2Card'
import ArchiveEmptyState from './ArchiveEmptyState'
import { api } from '../../../services/api'
import { isRoundDone } from '../../../services/playedRounds'
import {
  getArchiveDates,
  getTodayMST,
  groupByYear
} from '../../../utils/dateUtils'
import { containers, spacing, colors } from '../../../constants/theme'

/** The Round 1 and Round 2 tabs; the choice is in the address (?round=2). */
const RoundTabs = ({ round, onChange }) => (
  <div
    role="tablist"
    style={{
      display: 'flex',
      gap: 6,
      maxWidth: 320,
      margin: `0 auto ${spacing.xl}`,
      padding: 4,
      borderRadius: 12,
      background: 'rgba(30, 41, 59, 0.8)'
    }}>
    {[1, 2].map((n) => (
      <button
        key={n}
        type="button"
        role="tab"
        aria-selected={round === n}
        onClick={() => onChange(n)}
        style={{
          flex: 1,
          padding: '8px 0',
          border: 'none',
          borderRadius: 9,
          font: 'inherit',
          fontSize: 14,
          fontWeight: 700,
          cursor: 'pointer',
          background: round === n ? '#2563eb' : 'transparent',
          color: round === n ? '#ffffff' : colors.textMuted
        }}>
        Round {n}
      </button>
    ))}
  </div>
)

/** The cards of each year under the year's heading, newest year first. */
const ByYear = ({ items, dateOf, renderCard }) =>
  groupByYear(items, dateOf).map(({ year, items: yearItems }) => (
    <section key={year} style={{ marginBottom: spacing.xl }}>
      <h2
        style={{
          margin: `0 0 ${spacing.md}`,
          fontSize: 18,
          fontWeight: 800,
          color: colors.textPrimary
        }}>
        {year}
      </h2>
      <ArchiveDateGrid>{yearItems.map(renderCard)}</ArchiveDateGrid>
    </section>
  ))

/** Past round 2 games, from the server; null while loading. */
const useRound2Games = (dates) => {
  const [games, setGames] = useState(null)
  useEffect(() => {
    let isCurrent = true
    api
      .listRound2()
      .then((response) => isCurrent && setGames(response.games ?? []))
      .catch(() => isCurrent && setGames([]))
    return () => {
      isCurrent = false
    }
  }, [])
  return useMemo(() => {
    if (!games) return null
    const shown = new Set(dates)
    return games.filter((game) => shown.has(game.date))
  }, [games, dates])
}

const Archive = () => {
  const [params, setParams] = useSearchParams()
  const round = params.get('round') === '2' ? 2 : 1
  const archiveDates = useMemo(() => {
    const today = getTodayMST()
    return getArchiveDates().filter((date) => date !== today)
  }, [])
  const round2Games = useRound2Games(archiveDates)

  return (
    <div
      style={{
        maxWidth: containers.lg,
        margin: `${spacing['2xl']} auto`,
        padding: `0 ${spacing.xl}`
      }}>
      <PageHeader
        icon={Calendar}
        title="Archive"
        subtitle="Play past daily games"
      />

      <InfoBox
        variant="warning"
        style={{
          maxWidth: '600px',
          margin: `0 auto ${spacing.xl}`
        }}>
        <p style={{ margin: 0 }}>
          <strong style={{ color: colors.textPrimary }}>Note:</strong> Archive
          games are for practice only. They don't count towards your statistics
          or streaks.
        </p>
      </InfoBox>

      <RoundTabs
        round={round}
        onChange={(n) => setParams(n === 2 ? { round: '2' } : {})}
      />

      {round === 1 &&
        (archiveDates.length === 0 ? (
          <ArchiveEmptyState />
        ) : (
          <ByYear
            items={archiveDates}
            renderCard={(date) => (
              <ArchiveDateCard
                key={date}
                date={date}
                isDone={isRoundDone(date, 1)}
              />
            )}
          />
        ))}
      {round === 2 &&
        (round2Games === null ? (
          <p style={{ textAlign: 'center', color: colors.textMuted }}>
            Loading...
          </p>
        ) : round2Games.length === 0 ? (
          <ArchiveEmptyState />
        ) : (
          <ByYear
            items={round2Games}
            dateOf={(game) => game.date}
            renderCard={(game) => (
              <Round2Card
                key={game.date}
                date={game.date}
                type={game.type}
                isDone={isRoundDone(game.date, 2)}
              />
            )}
          />
        ))}
    </div>
  )
}

export default Archive
